require 'test_helper'

class StaticPagesControllerTest < ActionDispatch::IntegrationTest
  test "should get index" do
    get root_url
    assert_response :success
  end

  test "public pages no longer embed the legacy Google Analytics snippet" do
    get root_url
    assert_response :success
    assert_no_match(/google-analytics|_gaq/, response.body)
  end

  test "admin requires authentication" do
    get admin_url
    assert_response :unauthorized
  end

  test "no-JS list keeps old ?status=preprint links working" do
    Paper.create!(title: 'An arXiv Pre-print', year: 2026, self_order: 1, status: :preprint,
                  arxiv_url: '2509.01234')
    get '/publications', params: { status: 'preprint' }
    assert_response :success
    assert_select 'noscript' do |noscript|
      html = Nokogiri::HTML.fragment(noscript.first.inner_html)
      item = html.css('.plain-list li').find { |li| li.text.include?('An arXiv Pre-print') }
      assert item, 'the pre-print should be listed'
      assert_match(/Pre-print/, item.css('.paper-venue').text)
      assert item.css("a[href='https://arxiv.org/abs/2509.01234']").any?
      assert_match(/including pre-prints/, html.css('.results-bar').text)
    end
  end

  test "plain list hides pre-prints by default and shows them with ?preprints=on" do
    Paper.create!(title: 'A Venue Paper', venue: 'CHI', year: 2026, self_order: 1)
    Paper.create!(title: 'A Hidden Pre-print', year: 2026, self_order: 1, status: :preprint,
                  arxiv_url: '2509.01234')

    get '/publications/plain'
    assert_select '.plain-list li', text: /A Venue Paper/
    assert_select '.plain-list li', text: /A Hidden Pre-print/, count: 0

    get '/publications/plain', params: { preprints: 'on' }
    assert_select '.plain-list li', text: /A Hidden Pre-print/
    assert_select '.results-bar', /including pre-prints/
  end

  test "the interactive list gets every paper, with anchors, in its props" do
    paper = Paper.create!(title: 'Privy: Envisioning Risks', venue: 'ACM CHI (CHI)', year: 2026, self_order: 1)
    get '/publications'
    props = JSON.parse(css_select("[data-react-class='Publications']").first['data-react-props'])
    listed = props['papers'].find { |p| p['id'] == paper.id }
    assert_equal 'privy-chi-2026', listed['anchor']
    assert_nil listed['pdfUrl'], 'no hosted PDF, so no PDF link'
  end

  test "admin pages use the admin layout, whose script runs the delete links" do
    ENV['PERSONAL_UN'] = 'testadmin'
    ENV['PERSONAL_PASS'] = 'testpass'
    auth = { 'HTTP_AUTHORIZATION' => ActionController::HttpAuthentication::Basic.encode_credentials('testadmin', 'testpass') }
    [admin_url, '/awards/new', '/papers/new'].each do |path|
      get path, headers: auth
      assert_response :success
      assert_select "link[href*='/assets/admin']", 1, path
      assert_select "script[src*='/assets/admin']", 1, path
      assert_select '.site-header', false, path
    end
  end
end
