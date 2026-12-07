require 'test_helper'
require 'minitest/mock'

# SF-02/SF-13: crawlable section URLs serve the full continuous page with
# per-section canonical/title/meta; year URLs redirect to filtered views.
class SectionPagesTest < ActionDispatch::IntegrationTest
  SECTIONS = %w[about recruiting students publications].freeze

  test "each section URL serves the full page with every section anchor present" do
    SECTIONS.each do |section|
      get "/#{section}"
      assert_response :success
      # The analytics pipeline (journey_tracking.js, AnalyticsEventsController::SECTIONS)
      # depends on these exact ids being present on the one continuous page.
      SECTIONS.each do |id|
        assert_match(/id=['"]#{id}['"]/, response.body, "/#{section} should render ##{id}")
      end
    end
  end

  test "each section URL carries its own canonical link" do
    SECTIONS.each do |section|
      get "/#{section}"
      assert_response :success
      assert_match(%r{href='http://www\.example\.com/#{section}' rel='canonical'}, response.body)
    end
  end

  test "root canonicalizes to the root URL, not a section" do
    get root_url
    assert_response :success
    assert_match(%r{href='http://www\.example\.com/' rel='canonical'}, response.body)
  end

  test "publications and recruiting get section-specific titles and descriptions" do
    get "/publications"
    assert_match(%r{<title>Publications · Sauvik Das</title>}, response.body)
    assert_match(/Searchable database/, response.body)

    get "/recruiting"
    assert_match(%r{<title>Prospective Ph\.D\. Students · Sauvik Das</title>}, response.body)

    get "/about"
    assert_match(%r{<title>Sauvik Das · Human-Centered Security, Privacy &amp; AI</title>}, response.body)
  end

  test "year URLs redirect to filtered publication views" do
    get "/2026"
    assert_redirected_to "/publications?year=2026"
  end

  test "non-section and non-year top-level paths do not match the section route" do
    assert_raises(ActionController::RoutingError) { get "/1999" }
    assert_raises(ActionController::RoutingError) { get "/bogus" }
  end

  test "existing resource routes are not shadowed by the section route" do
    get "/papers.json"
    assert_response :success
    get "/travels.json"
    assert_response :success
    get "/admin"
    assert_response :unauthorized
  end

  test "student labels carry no typos (SF-03)" do
    get "/students"
    assert_response :success
    assert_no_match(/Phyiscally|collectve/, response.body)
    assert_match(/Physically-intuitive security/, response.body)
    assert_match(/Privacy collective action/, response.body)
  end

  test "Bill Watson is listed as the newest current student, linking to LinkedIn" do
    get "/students"
    assert_response :success
    current = css_select("#students .students-group").first
    bill = css_select(current, "li.person").last
    assert_select bill, "a[href='https://www.linkedin.com/in/nextbillyonair/']", text: /Bill Watson/
    assert_select bill, ".person-topic", text: "Privacy-respecting agents"
    assert_select bill, "img[src*='people/bw']"
  end

  test "recruiting keeps actionable next steps beside the status (SF-01)" do
    get "/recruiting"
    assert_response :success
    assert_match(/Apply via HCII/, response.body)
    assert_match(/Apply to the HCII Ph\.D\. program/, response.body)
    assert_match(%r{hcii\.cmu\.edu/academics/phd-hci}, response.body)
  end

  test "recruiting status is stated once, in the hero callout, and students apply via HCII" do
    get "/recruiting"
    assert_response :success
    assert_select ".status-callout", 1
    assert_select ".status-callout .status-line", text: /\ARecruiting Ph\.D\. students for the 2026–27 cycle\z/
    assert_select ".status-callout a[href='/recruiting']", text: "How to apply\u00A0→"
    assert_no_match(/Not recruiting|do not plan on accepting/, response.body)
    assert_select "#recruiting .steps a[href^='mailto:']", false, "the student path should not invite email"
  end

  test "a closed cycle says so and still points students to HCII" do
    SiteContent.stub(:recruiting, { open: false, cycle: "2027–28", updated: "May 2027" }) do
      get "/recruiting"
    end
    assert_response :success
    assert_select ".status-callout.is-closed .status-line", text: /\ANot recruiting Ph\.D\. students for the 2027–28 cycle\z/
    assert_select ".status-callout a", text: "Applying to HCII\u00A0→"
    assert_select "#recruiting .recruiting-lead", text: /I’m not taking new Ph\.D\. students in the 2027–28 cycle/
    assert_select "#recruiting .step-title", text: "List the HCII faculty you’d like to work with"
  end

  test "the apply link opens the HCII admissions page in a new tab (fuguUX SF-01)" do
    get "/recruiting"
    assert_response :success
    admissions = "https://www.hcii.cmu.edu/academics/phd-hci/admissions"
    assert_select "#recruiting a[href='#{admissions}'][target='_blank']", text: /Apply via HCII/ do |links|
      assert_match(/opens HCII site in a new tab/, links.first["aria-label"])
    end
  end

  test "collaborators get the email address with a Copy button, apart from the student steps" do
    get "/recruiting"
    assert_select "#recruiting .collab a[href='mailto:sauvik@cmu.edu']", text: "sauvik@cmu.edu"
    assert_select "#recruiting .collab button.copy-btn[data-copy='sauvik@cmu.edu'][aria-label='Copy email address']"
    assert_select "#recruiting .collab [role='status'][data-copy-status]"
  end

  test "research directions sit under a labeled heading and link to paper cards (fuguUX SF-01)" do
    get "/about"
    assert_response :success
    assert_select "#research-directions h2", text: "Research directions"
    assert_no_match(/Skim the research directions/, response.body)
    assert_select "#research-directions .direction[id^='direction-']", SiteContent::RESEARCH_DIRECTIONS.length
  end

  test "selected honors names every press outlet and funder by its logo's alt text" do
    get "/about"
    assert_response :success
    assert_select "#honors h2", text: "Selected honors"
    SiteContent::PRESS.each do |outlet|
      assert_select "#honors a[href='#{outlet[:url]}'] img.logo[alt='#{outlet[:name]}']"
    end
    SiteContent::FUNDERS.each do |funder|
      assert_select "#honors img.logo[alt='#{funder[:name]}']"
    end
  end

  test "the header nav and the phone tab bar link every section" do
    get root_url
    assert_response :success
    SECTIONS.each do |s|
      assert_select ".site-nav a[href='/#{s}'][data-section='#{s}']"
      assert_select ".tab-bar a[href='/#{s}'][data-section='#{s}']"
    end
    assert_select "footer.site-footer a", text: "Bluesky"
  end

  test "cv download analytics attribute survives the redesign" do
    get root_url
    assert_response :success
    assert_select "#about a[data-analytics-event='cv_download']", text: /CV/
  end

  test "the plain list serves every paper as links without JavaScript, filtered on the server" do
    get "/publications/plain", params: { q: "nothing-matches-this" }
    assert_response :success
    assert_select "h1", "Publications"
    assert_select "label[for='plain-q']", "Search publications"
    assert_select ".results-count", "0 papers"
    assert_select ".results-bar", text: /Filtered: “nothing-matches-this”\./
    assert_select "header .site-nav a[aria-current]", false
  end

  test "a student's papers link is separate from their website link" do
    paper = Paper.create!(title: 'Shared Paper', venue: 'CHI', year: 2025, self_order: 2)
    paper.authors = [Author.create!(name: 'Isadora Krsek')]
    get "/students"
    assert_select "li.person", text: /Isadora Krsek/ do
      assert_select "a.person-name[href='https://www.isadorakrsek.com/']"
      assert_select "a.person-papers[href='/publications?author=isadora-krsek'][data-author-link='isadora-krsek']", text: "Read Isadora’s papers\u00a0→"
    end
    assert_select "li.person", text: /Hank/ do
      assert_select "a.person-papers", false, "Hank has no papers in this test database"
    end
    assert_equal "Hank", SiteContent.short_name("Hao-Ping (Hank) Lee")
    assert_select "li.person", text: /Bill Watson/ do
      assert_select "a.person-papers", false, "no link for a student without papers yet"
    end
  end
end
