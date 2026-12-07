class StaticPagesController < ApplicationController
  before_action :authenticate, except: [:index, :plain_publications]
  layout "admin", only: [:admin, :dktest]

  SECTIONS = SiteContent::SECTIONS.keys.freeze

  SECTION_TITLES = {
    "recruiting" => "Prospective Ph.D. Students · Sauvik Das",
    "students" => "Advisees · Sauvik Das",
    "publications" => "Publications · Sauvik Das"
  }.freeze

  SECTION_DESCRIPTIONS = {
    "recruiting" => "Ph.D. recruiting status and how to apply to work with Sauvik Das at Carnegie Mellon's " \
                    "Human-Computer Interaction Institute.",
    "students" => "Current Ph.D. students, post-docs and alumni of the SPUD Lab, directed by Sauvik Das at " \
                  "Carnegie Mellon's Human-Computer Interaction Institute.",
    "publications" => "Searchable database of Sauvik Das's publications on human-centered security, privacy " \
                      "and AI: filter by topic, method or year."
  }.freeze

  DEFAULT_DESCRIPTION = "Sauvik Das is an Associate Professor at Carnegie Mellon's Human-Computer Interaction " \
                        "Institute. He designs systems that give people more agency over their personal data " \
                        "and experiences online.".freeze

  # The one page. /about, /recruiting, /students and /publications all render
  # it and scroll to their section.
  def index
    @scroll_target = params[:section].presence_in(SECTIONS)
    section = @scroll_target || "about"
    @canonical_url = @scroll_target ? section_url(@scroll_target) : root_url
    @page_title = SECTION_TITLES[section]
    @page_description = SECTION_DESCRIPTIONS[section] || DEFAULT_DESCRIPTION
    @og_image_url = "#{request.base_url}#{helpers.asset_path("sauvik_bio_sphere.png")}"

    @recruiting = SiteContent.recruiting
    @catalog = PaperCatalog.new
    by_id = @catalog.papers.index_by(&:id)
    @directions = SiteContent::RESEARCH_DIRECTIONS.map do |direction|
      papers = direction[:papers].filter_map do |entry|
        paper = by_id[entry[:id]]
        next unless paper

        award = paper.awards.min_by { |a| Award::KINDS.keys.index(a.kind) || Award::KINDS.size }
        { link: entry[:link], anchor: paper.anchor, year: paper.year,
          note: entry[:note] || award&.label }
      end
      direction.merge(papers: papers)
    end
    @recognition = @catalog.recognition
    @student_paper_counts = @catalog.paper_counts((SiteContent::STUDENTS + SiteContent::ALUMNI).map { |p| p[:name] })

    @publications_props = {
      papers: @catalog.papers.map(&:list_props),
      topics: @catalog.topics,
      methods: PaperCatalog::METHODS
    }
    @noscript_papers, @noscript_filters = @catalog.filter(params)
    @structured_papers_json_ld = structured_data(@catalog.papers)
  end

  # The publications as plain links: the fallback when the interactive list
  # can't run. Takes the same filter parameters as the interactive list.
  def plain_publications
    @page_title = "Publications (plain list) · Sauvik Das"
    @page_description = SECTION_DESCRIPTIONS["publications"]
    @canonical_url = publications_plain_url
    @catalog = PaperCatalog.new
    @papers, @filters = @catalog.filter(params)
  end

  def dktest
    @params = params
  end

  def admin
  end

  private

  def structured_data(papers)
    person = {
      "@type" => "Person",
      "name" => "Sauvik Das",
      "jobTitle" => "Associate Professor",
      "email" => "mailto:#{SiteContent::EMAIL}",
      "worksFor" => { "@type" => "Organization", "name" => "Carnegie Mellon University" },
      "affiliation" => {
        "@type" => "Organization",
        "name" => "Carnegie Mellon University, Human-Computer Interaction Institute",
        "url" => "https://www.hcii.cmu.edu"
      },
      "url" => @canonical_url,
      "image" => @og_image_url,
      "sameAs" => SiteContent::ELSEWHERE.values
    }
    articles = papers.map do |paper|
      {
        "@type" => "ScholarlyArticle",
        "headline" => paper.title,
        "author" => paper.byline.map { |a| { "@type" => "Person", "name" => a[:name] } },
        "datePublished" => paper.year.to_s,
        "isPartOf" => paper.venue,
        "url" => "#{request.base_url}/publications##{paper.anchor}",
        "sameAs" => paper.doi.present? ? "https://doi.org/#{paper.doi}" : nil,
        "identifier" => paper.doi.presence
      }.compact
    end
    { "@context" => "https://schema.org", "@graph" => [person] + articles }.to_json
  end
end
