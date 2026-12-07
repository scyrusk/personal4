require 'test_helper'

class AwardTest < ActiveSupport::TestCase
  test "standard awards get a kind and a sentence-case label" do
    { 'Best Paper' => :best, 'Distinguished Paper' => :distinguished,
      'Best Paper Honorable Mention' => :honorable }.each do |body, kind|
      assert_equal kind, Award.new(body: body).kind, body
    end
    assert_equal 'Best paper honorable mention', Award.new(body: 'Best Paper Honorable Mention').label
  end

  test "other awards keep their names as entered" do
    award = Award.new(body: 'NSA Best Scientific Cybersecurity Paper')
    assert_nil award.kind
    assert_equal 'NSA Best Scientific Cybersecurity Paper', award.label
  end
end
