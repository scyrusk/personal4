# == Schema Information
#
# Table name: awards
#
#  id         :integer          not null, primary key
#  year       :integer
#  body       :text
#  paper_id   :integer
#  created_at :datetime         not null
#  updated_at :datetime         not null
#  pinned     :boolean
#

class Award < ActiveRecord::Base
  belongs_to :paper, optional: true

  # The standard best-paper awards, in the order Recognition lists them.
  # Matched against the body as entered in the admin form.
  KINDS = {
    best: /\Abest paper\z/i,
    distinguished: /\Adistinguished paper\z/i,
    honorable: /\Abest paper honorable mention\z/i
  }.freeze

  def kind
    KINDS.find { |_, pattern| body.to_s.strip.match?(pattern) }&.first
  end

  # Sentence case for the standard awards ("Best paper honorable mention");
  # other awards keep their proper names as entered.
  def label
    kind ? body.to_s.strip.capitalize : body.to_s.strip
  end

  def as_json(options)
    {
      id: self.id,
      year: self.year,
      body: self.body,
      pinned: self.pinned,
      paper: self.paper.present? ? self.paper.as_json(options) : {}
    }
  end
end
