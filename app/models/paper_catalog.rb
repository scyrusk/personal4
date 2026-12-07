# The publications list's vocabulary and server-side filtering. The React
# list (publications.js.jsx) filters in the browser with the same URL
# parameters; this class serves the plain no-JavaScript list at
# /publications/plain and inside <noscript>.
#
# Parameters: q (words), topic and method (comma-separated slugs), award=1,
# author (a slugged name, e.g. isadora-krsek), year, sort=downloads, preprints=on. Older links still work: tag=award-winning,
# tag=<topic slug>, status=preprint.
class PaperCatalog
  METHODS = %w[Quantitative Qualitative].freeze
  TOPIC_COUNT = 3

  def self.slug(label)
    label.to_s.downcase.gsub(/[^a-z0-9]+/, "-").gsub(/\A-+|-+\z/, "")
  end

  def self.tags_of(paper)
    paper.tags.to_s.split(";").map(&:strip).reject(&:empty?)
  end

  attr_reader :papers

  def initialize(papers = Paper.includes(:awards, paper_author_links: :author).order(year: :desc, id: :desc).to_a)
    @papers = papers
    assign_unique_anchors
  end

  # The most common tags among published papers, method tags aside, labeled in
  # sentence case except for acronyms ("AI", "Privacy", "Social cybersecurity").
  def topics
    @topics ||= begin
      tally = Hash.new(0)
      spellings = Hash.new { |h, k| h[k] = Hash.new(0) }
      papers.reject(&:preprint?).each do |paper|
        self.class.tags_of(paper).uniq { |t| t.downcase }.each do |tag|
          next if METHODS.any? { |m| m.casecmp?(tag) }

          tally[tag.downcase] += 1
          spellings[tag.downcase][tag] += 1
        end
      end
      tally.sort_by { |key, count| [-count, key] }.first(TOPIC_COUNT).map do |key, _|
        # Prefer a capitalized spelling ("AI" over "ai"), then the most common
        spelled = spellings[key].max_by { |spelling, count| [spelling == spelling.downcase ? 0 : 1, count] }.first
        words = spelled.split(/\s+/).each_with_index.map do |word, i|
          next word if word.scan(/[A-Z]/).length > 1

          i.zero? ? word.capitalize : word.downcase
        end
        words.join(" ")
      end
    end
  end

  RECOGNITION_ROWS = [
    { kind: :best, one: "best paper award", many: "best paper awards" },
    { kind: :distinguished, one: "distinguished paper award", many: "distinguished paper awards" },
    { kind: :honorable, one: "best paper honorable mention", many: "best paper honorable mentions" }
  ].freeze

  # Counts for the Recognition block: every awarded paper, then the standard
  # best-paper awards with their years ("2 best paper awards · 2013, 2024").
  def recognition
    awarded = papers.select { |p| p.awards.any? }
    rows = RECOGNITION_ROWS.filter_map do |row|
      years = awarded.flat_map { |p| p.awards.select { |a| a.kind == row[:kind] }.map { p.year } }.sort
      next if years.empty?

      span = years.length > 2 ? "#{years.first}–#{years.last}" : years.uniq.join(", ")
      { text: "#{years.length} #{years.length == 1 ? row[:one] : row[:many]} · #{span}" }
    end
    { awarded: awarded.length, rows: rows }
  end

  # How many published papers each person co-authored, by name: the count a
  # student's "N papers" link shows (the list hides pre-prints by default).
  def paper_counts(names)
    published = papers.reject(&:preprint?)
    names.index_with do |name|
      slug = self.class.slug(name)
      published.count { |p| p.byline.any? { |a| self.class.slug(a[:name]) == slug } }
    end
  end

  # Filters the catalog by the request's parameters. Returns the matching papers
  # and the plain-language names of the filters applied.
  def filter(params)
    list = papers
    applied = []
    topic_slugs = csv(params[:topic])
    method_slugs = csv(params[:method])
    award = params[:award] == "1"

    legacy_tag = params[:tag].to_s
    if legacy_tag == "award-winning"
      award = true
    elsif legacy_tag.present?
      topic_slugs |= [legacy_tag]
    end
    preprints = params[:preprints] == "on" || params[:status] == "preprint"

    list = list.reject(&:preprint?) unless preprints
    { topic_slugs => :topics, method_slugs => :methods }.each do |slugs, kind|
      next if slugs.empty?

      labels = kind == :topics ? topics : METHODS
      chosen = labels.select { |l| slugs.include?(self.class.slug(l)) }
      next if chosen.empty?

      list = list.select { |p| self.class.tags_of(p).any? { |t| chosen.any? { |c| c.casecmp?(t) } } }
      applied << chosen.join(" or ")
    end
    if award
      list = list.select { |p| p.awards.any? }
      applied << "Award-winning"
    end
    if params[:author].present?
      slug = params[:author].to_s
      name = papers.lazy.flat_map(&:byline).map { |a| a[:name] }.find { |n| self.class.slug(n) == slug }
      if name
        list = list.select { |p| p.byline.any? { |a| a[:name] == name } }
        applied << "Papers by #{name}"
      end
    end
    if params[:year].to_s.match?(/\A\d{4}\z/)
      list = list.select { |p| p.year == params[:year].to_i }
      applied << params[:year]
    end
    words = params[:q].to_s.downcase.split(/\s+/).reject(&:empty?)
    if words.any?
      list = list.select do |p|
        haystack = [p.title, p.venue, p.year, p.tags, p.summary, *p.byline.map { |a| a[:name] }].join(" ").downcase
        words.all? { |w| haystack.include?(w) }
      end
      applied << "“#{params[:q].strip}”"
    end
    applied << "including pre-prints" if preprints
    list = list.sort_by { |p| [-p.downloads.to_i, -p.year.to_i, -p.id] } if params[:sort] == "downloads"
    [list, applied]
  end

  private

  # Two papers rarely share an anchor (same opening words, venue and year).
  # When they do, the oldest keeps it and the others get their id appended,
  # so every card link opens the right paper.
  def assign_unique_anchors
    papers.group_by(&:base_anchor).each_value do |same|
      same.sort_by(&:id).each_with_index do |paper, i|
        paper.anchor = i.zero? ? paper.base_anchor : "#{paper.base_anchor}-#{paper.id}"
      end
    end
  end

  def csv(value)
    value.to_s.split(",").map(&:strip).reject(&:empty?)
  end
end
