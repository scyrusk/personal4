require 'test_helper'
require 'open3'

# The publications search runs in the browser; its ranking rules are tested with Node.
class PaperSearchJsTest < ActiveSupport::TestCase
  test "paper search JavaScript tests pass" do
    skip "node is not installed" unless system("node --version", out: File::NULL, err: File::NULL)
    out, status = Open3.capture2e("node", "--test", Rails.root.join("test/javascript/paper_search.test.js").to_s)
    assert status.success?, out
  end
end
