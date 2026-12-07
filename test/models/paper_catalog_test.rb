require 'test_helper'

class PaperCatalogTest < ActiveSupport::TestCase
  setup do
    Paper.delete_all
    @privacy = Paper.create!(title: 'Privacy Paper', venue: 'CHI', year: 2024, self_order: 1, tags: 'Privacy; Qualitative', downloads: 5)
    @ai = Paper.create!(title: 'AI Paper', venue: 'CHI', year: 2025, self_order: 1, tags: 'AI;privacy;Quantitative', downloads: 50)
    @social = Paper.create!(title: 'Social Paper', venue: 'CCS', year: 2013, self_order: 1, tags: 'Social cybersecurity', downloads: 1)
    @preprint = Paper.create!(title: 'Draft', year: 2026, self_order: 1, status: :preprint, tags: 'AI', arxiv_url: '2509.01234')
    Award.create!(paper: @social, body: 'Best Paper', year: 2013)
    Award.create!(paper: @ai, body: 'Best Paper Honorable Mention', year: 2025)
    @catalog = PaperCatalog.new
  end

  test "topics are the most common non-method tags of published papers, in sentence case" do
    assert_equal ['Privacy', 'AI', 'Social cybersecurity'], @catalog.topics
  end

  test "filter combines topic, method, award, year and words, and names what it applied" do
    papers, applied = @catalog.filter(ActionController::Parameters.new(topic: 'privacy', method: 'qualitative'))
    assert_equal [@privacy], papers
    assert_equal ['Privacy', 'Qualitative'], applied

    papers, applied = @catalog.filter(ActionController::Parameters.new(award: '1', q: 'social'))
    assert_equal [@social], papers
    assert_equal ['Award-winning', '“social”'], applied

    assert_equal [@ai], @catalog.filter(ActionController::Parameters.new(year: '2025')).first
  end

  test "pre-prints are left out unless asked for, including by the old status=preprint links" do
    refute_includes @catalog.filter(ActionController::Parameters.new).first, @preprint
    assert_includes @catalog.filter(ActionController::Parameters.new(preprints: 'on')).first, @preprint
    assert_includes @catalog.filter(ActionController::Parameters.new(status: 'preprint')).first, @preprint
  end

  test "old tag= links still filter" do
    assert_equal [@social, @ai], @catalog.filter(ActionController::Parameters.new(tag: 'award-winning')).first.sort_by(&:year)
    assert_equal [@social], @catalog.filter(ActionController::Parameters.new(tag: 'social-cybersecurity')).first
  end

  test "sort=downloads reorders without dropping papers" do
    papers, = @catalog.filter(ActionController::Parameters.new(sort: 'downloads'))
    assert_equal [@ai, @privacy, @social], papers
  end

  test "recognition counts awarded papers and each standard award with its years" do
    assert_equal({ awarded: 2, rows: [
      { text: '1 best paper award · 2013' },
      { text: '1 best paper honorable mention · 2025' }
    ] }, @catalog.recognition)
  end

  test "papers that would share an anchor get distinct ones, the oldest keeping the plain one" do
    twin = Paper.create!(title: 'Privacy Paper', venue: 'CHI', year: 2024, self_order: 1)
    anchors = PaperCatalog.new.papers.index_by(&:id).transform_values(&:anchor)
    assert_equal 'privacy-paper-2024', anchors[@privacy.id]
    assert_equal "privacy-paper-2024-#{twin.id}", anchors[twin.id]
  end

  test "author= filters to one co-author's papers, and paper_counts counts their published ones" do
    ada = Author.create!(name: 'Ada Lovelace')
    @privacy.authors = [ada]
    @preprint.authors = [ada]
    catalog = PaperCatalog.new
    papers, applied = catalog.filter(ActionController::Parameters.new(author: 'ada-lovelace'))
    assert_equal [@privacy], papers
    assert_equal ['Papers by Ada Lovelace'], applied
    assert_equal({ 'Ada Lovelace' => 1, 'Nobody' => 0 }, catalog.paper_counts(['Ada Lovelace', 'Nobody']))
    assert_equal 4 - 1, catalog.filter(ActionController::Parameters.new(author: 'nobody')).first.length,
                 'an unknown author is ignored'
  end
end
