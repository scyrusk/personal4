module ApplicationHelper
  # Lucide icons (https://lucide.dev, ISC license), drawn once in the layout's
  # sprite (layouts/_icons) and referenced by id. Icons are decorative: the text
  # beside each one carries the meaning.
  ICONS = {
    "arrow-up-right" => '<path d="M7 7h10v10"/><path d="M7 17 17 7"/>',
    "check" => '<path d="M20 6 9 17l-5-5"/>',
    "chevron-down" => '<path d="m6 9 6 6 6-6"/>',
    "chevron-up" => '<path d="m18 15-6-6-6 6"/>',
    "sliders" => '<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/>',
    "search" => '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    "x" => '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    "user" => '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    "graduation-cap" => '<path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/>',
    "users" => '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    "book-open" => '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  }.freeze

  def icon(name, css_class = nil)
    raise ArgumentError, "unknown icon #{name}" unless ICONS.key?(name)

    tag.svg(tag.use(href: "#i-#{name}"), class: ["icon", css_class].compact.join(" "),
                                          "aria-hidden": "true", focusable: "false")
  end

  def icon_sprite
    symbols = ICONS.map { |name, body| %(<symbol id="i-#{name}" viewBox="0 0 24 24">#{body}</symbol>) }.join
    %(<svg xmlns="http://www.w3.org/2000/svg" style="display:none">#{symbols}</svg>).html_safe
  end
end
