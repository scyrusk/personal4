# == Schema Information
#
# Table name: papers
#
#  id               :integer          not null, primary key
#  self_order       :integer
#  year             :integer
#  venue            :text
#  downloads        :integer
#  likes            :integer
#  created_at       :datetime         not null
#  updated_at       :datetime         not null
#  title            :string
#  backing_type     :integer
#  pdf              :string
#  thumbnail        :string
#  summary          :text
#  slides           :string
#  html_slides_url  :string
#  html_paper_url   :string
#  presentation_url :string
#  video_url        :string
#  tags             :text
#  tweets           :string
#

require 'test_helper'
require 'minitest/mock'

class PaperTest < ActiveSupport::TestCase
  test "papers default to published" do
    assert Paper.new.published?
  end

  test "arxiv_url normalizes bare ids and abs/pdf URLs to the abstract page" do
    paper = Paper.new
    {
      '2509.01234'                              => 'https://arxiv.org/abs/2509.01234',
      ' https://arxiv.org/pdf/2509.01234v2.pdf ' => 'https://arxiv.org/abs/2509.01234v2',
      'http://www.arxiv.org/abs/2509.01234/'     => 'https://arxiv.org/abs/2509.01234',
      'cs.HC/0601001'                           => 'https://arxiv.org/abs/cs.HC/0601001'
    }.each do |input, expected|
      paper.arxiv_url = input
      assert_equal expected, paper.arxiv_url, "for #{input.inspect}"
    end
    assert_equal 'cs.HC/0601001', paper.arxiv_id
  end

  test "arxiv_url keeps unrecognized links as entered and blanks to nil" do
    paper = Paper.new(arxiv_url: 'https://example.org/preprint')
    assert_equal 'https://example.org/preprint', paper.arxiv_url
    assert_nil paper.arxiv_id
    paper.arxiv_url = '  '
    assert_nil paper.arxiv_url
  end

  test "venue-less pre-prints cite as arXiv" do
    paper = Paper.create!(title: 'T', year: 2026, self_order: 1, status: :preprint, arxiv_url: '2509.01234')
    assert_equal 'Sauvik Das. T. arXiv. 2026', paper.citation
    assert_equal 'preprint', paper.as_json(nil)[:status]
    assert_equal '2509.01234', paper.as_json(nil)[:arxiv_id]
  end

  test "venue_parts splits the abbreviation from the long name" do
    assert_equal ['CHI', 'ACM Conference on Human Factors in Computing Systems'],
                 Paper.new(venue: 'ACM Conference on Human Factors in Computing Systems (CHI)').venue_parts
    assert_equal [nil, 'New Security Paradigms Workshop'], Paper.new(venue: 'New Security Paradigms Workshop').venue_parts
    assert_equal [nil, nil], Paper.new.venue_parts
  end

  test "anchor uses the title's first words before a colon, the venue and the year" do
    paper = Paper.new(title: 'Privy: Envisioning and Mitigating Privacy Risks', venue: 'ACM CHI (CHI)', year: 2026)
    assert_equal 'privy-chi-2026', paper.anchor
    long = Paper.new(title: 'Increasing Security Sensitivity With Social Proof', venue: 'ACM CCS (CCS)', year: 2014)
    assert_equal 'increasing-security-sensitivity-with-ccs-2014', long.anchor
    assert_equal 'do-vision-language-models-2026', Paper.new(title: 'Do Vision-Language Models Respect?', year: 2026).anchor
  end

  test "byline inserts Sauvik Das at self_order" do
    paper = Paper.create!(title: 'T', year: 2026, self_order: 2)
    paper.authors = [Author.create!(name: 'Ada Lovelace'), Author.create!(name: 'Alan Turing')]
    assert_equal ['Ada Lovelace', 'Sauvik Das', 'Alan Turing'], paper.reload.byline.map { |a| a[:name] }
    assert paper.byline[1][:self]
  end

  test "list_props links the hosted PDF and the publisher by DOI" do
    paper = Paper.create!(title: 'T', year: 2026, self_order: 1, doi: '10.1145/1', html_paper_url: 'https://example.org')
    hosted = Struct.new(:present?, :url).new(true, '/uploads/paper.pdf')
    props = paper.stub(:pdf, hosted) { paper.list_props }
    assert_equal "/papers/#{paper.id}/serve", props[:pdfUrl]
    assert_equal 'https://doi.org/10.1145/1', props[:publisherUrl]
    assert props[:publisherIsDoi]
  end
end
