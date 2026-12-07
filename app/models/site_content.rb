# Hand-written content for the one-page site: recruiting status, research
# directions, students and links. Papers and awards come from the database.
module SiteContent
  EMAIL = "sauvik@cmu.edu".freeze
  HCII_ADMISSIONS_URL = "https://www.hcii.cmu.edu/academics/phd-hci/admissions".freeze
  ADVICE_VIDEO_URL = "https://www.youtube.com/watch?v=JqD2arlzXVE".freeze

  # Section ids are an analytics invariant (journey_tracking.js and
  # AnalyticsEventsController::SECTIONS) and the four crawlable URLs.
  SECTIONS = {
    "about" => "About",
    "recruiting" => "Recruiting",
    "students" => "Advisees",
    "publications" => "Publications"
  }.freeze
  SECTION_ICONS = {
    "about" => "user",
    "recruiting" => "graduation-cap",
    "students" => "users",
    "publications" => "book-open"
  }.freeze

  ELSEWHERE = {
    "Blog" => "https://sauvik-das.medium.com/",
    "Bluesky" => "https://bsky.app/profile/sauvik.me",
    "LinkedIn" => "https://www.linkedin.com/in/sauvik-das-71b66a1b",
    "Mastodon" => "https://hci.social/@sauvik"
  }.freeze

  # The one source for the recruiting status. The hero callout and the
  # Prospective Ph.D. students section both read it.
  RECRUITING = {
    open: true,
    cycle: "2026–27",
    updated: "December 2026"
  }.freeze

  def self.recruiting
    RECRUITING
  end

  # What a person goes by: a nickname in parentheses ("Hao-Ping (Hank) Lee"
  # is Hank), otherwise their first name
  def self.short_name(name)
    name[/\(([^)]+)\)/, 1] || name.split.first
  end

  # Selected honors: outlets that covered the lab's work, newest story first
  # (each logo links to that story; the page adds "and others"), and the
  # lab's funders. Logos are one-colour files in app/assets/images/logos;
  # `height` balances their optical size.
  PRESS = [
    { name: "Bloomberg", logo: "bloomberg.svg", height: 18,
      url: "https://www.bloomberg.com/news/articles/2026-03-05/pentagon-feud-with-anthropic-shines-light-on-mass-surveillance" },
    { name: "Scientific American", logo: "scientific-american.svg", height: 26,
      url: "https://www.scientificamerican.com/article/what-the-meta-and-google-verdict-means-for-social-media-design/" },
    { name: "ABC News", logo: "abc-news.svg", height: 24,
      url: "https://abcnews.go.com/Business/elon-musk-releases-code-ai-chatbot-matters/story?id=108239418" },
    { name: "New Scientist", logo: "new-scientist.svg", height: 17,
      url: "https://www.newscientist.com/article/2455742-audio-ais-are-trained-on-data-full-of-bias-and-offensive-language/" },
    { name: "The Atlantic", logo: "the-atlantic.svg", height: 17,
      url: "https://www.theatlantic.com/technology/archive/2018/06/did-cambridge-analytica-actually-change-facebook-users-behavior/562154/" },
    { name: "Financial Times", logo: "financial-times.svg", height: 28,
      url: "https://www.ft.com/content/b1b5e5d6-0dc9-11e5-aa7b-00144feabdc0" }
  ].freeze

  FUNDERS = [
    { name: "U.S. National Science Foundation", logo: "nsf.png", height: 40 },
    { name: "Google", logo: "google.svg", height: 24 },
    { name: "Meta", logo: "meta.svg", height: 20 },
    { name: "UK AI Security Institute", logo: "uk-aisi.svg", height: 22 },
    { name: "Oracle Research", logo: "oracle.svg", height: 14 },
    { name: "Schmidt Sciences", logo: "schmidt-sciences.svg", height: 40 }
  ].freeze

  # Each direction names two papers by database id. `link` is the short title
  # shown on the home page; `note` replaces the award line when the paper's
  # recognition needs explaining.
  RESEARCH_DIRECTIONS = [
    { slug: "ai-privacy", title: "AI privacy for practitioners",
      summary: "Tools and taxonomies that help people who build AI products spot and reduce privacy risks.",
      papers: [{ id: 69, link: "Privy" }, { id: 51, link: "Deepfakes, Phrenology, Surveillance, and More!" }] },
    { slug: "human-ai-teaming", title: "Human-AI teaming for usable security and privacy",
      summary: "AI assistants that help people judge and act on their own privacy and security risks.",
      papers: [{ id: 70, link: "Supporting Informed Self-Disclosure" }, { id: 66, link: "Imago Obscura" }] },
    { slug: "language-model-risks", title: "Evaluating language model risks",
      summary: "Measuring what language and vision-language models reveal or infer about people, and the biases behind their decisions.",
      papers: [{ id: 71, link: "Do Vision-Language Models Respect Contextual Integrity in Location Disclosure?" },
               { id: 64, link: "Actions Speak Louder Than Words" }] },
    { slug: "agentic-ai", title: "Evaluating and leveraging agentic AI",
      summary: "Where AI agents fall short for the people who use them, and agent simulations that help people reason about policy.",
      papers: [{ id: 74, link: "WhatIf" }, { id: 72, link: "Why Johnny Can’t Use Agents" }] },
    { slug: "adversarial-ml", title: "Human-centered adversarial machine learning",
      summary: "Defenses that let people resist AI systems they don’t control.",
      papers: [{ id: 27, link: "Subversive AI", note: "Workshop paper" },
               { id: 49, link: "The Subversive AI Acceptance Scale (SAIA-8)" }] },
    { slug: "collective-action", title: "Privacy collective action and governance",
      summary: "How communities document privacy harms and act on them together.",
      papers: [{ id: 39, link: "“A Reasonable Thing to Ask For”" },
               { id: 42, link: "The Slow Violence of Surveillance Capitalism" }] },
    { slug: "physical-privacy", title: "Physically-intuitive privacy and security",
      summary: "Controls you can see and touch, like webcam covers and microphone power switches.",
      papers: [{ id: 35, link: "Smart Webcam Cover" }, { id: 46, link: "Powering for Privacy" }] },
    { slug: "social-cybersecurity", title: "Social cybersecurity",
      summary: "How social influence shapes the security choices people make.",
      papers: [{ id: 9, link: "Increasing Security Sensitivity With Social Proof",
                 note: "Honorable mention, National Security Agency cybersecurity paper competition" },
               { id: 36, link: "SoK: Social Cybersecurity", note: "A systematization-of-knowledge (SoK) survey" }] }
  ].freeze

  STUDENTS = [
    { name: "Hao-Ping (Hank) Lee", site: "hankhplee.com", link: "https://hankhplee.com/", image: "people/hhpl.jpg",
      topic: "AI privacy", role: "CMU Ph.D.", years: "2021–present" },
    { name: "Isadora Krsek", site: "isadorakrsek.com", link: "https://www.isadorakrsek.com/", image: "people/ik.jpg",
      topic: "NLP for privacy and security", role: "CMU Ph.D.", years: "2022–present" },
    { name: "Kyzyl Monteiro", site: "kyzyl.me", link: "https://www.kyzyl.me/", image: "people/km.jpg",
      topic: "Intelligent agents for security", role: "CMU Ph.D.", years: "2023–present" },
    { name: "William Agnew", site: "their Google site", link: "https://sites.google.com/cs.washington.edu/william-agnew/home",
      image: "people/wa.jpg", topic: "Community-centered AI", role: "CMU post-doc", years: "2023–present" },
    { name: "Yuxuan Li", site: "yuxuanli.com", link: "https://yuxuanli.com/", image: "people/yl.jpg",
      topic: "Social agent simulation and policy", role: "CMU Ph.D.", years: "2024–present" },
    { name: "Bill Watson", site: "LinkedIn", link: "https://www.linkedin.com/in/nextbillyonair/", image: "people/bw.jpg",
      topic: "Privacy-respecting agents", role: "CMU Ph.D.", years: "2026–present" }
  ].freeze

  ALUMNI = [
    { name: "Youngwook Do", site: "youngwookdo.me", link: "http://www.youngwookdo.me/", image: "people/ywd.jpg",
      topic: "Physically-intuitive security", years: "2018–2023", now: "now at JP Morgan Chase" },
    { name: "Yuxi Wu", site: "yuxi-wu.github.io", link: "https://yuxi-wu.github.io/", image: "people/yw.jpg",
      topic: "Privacy collective action", years: "2019–2024", now: "now post-doc, Northeastern" },
    { name: "Jacob Logas", site: "logas.me", link: "https://logas.me/", image: "people/pjl.jpg",
      topic: "Subversive AI", years: "2019–2025", now: "now Asst. Prof., Franklin & Marshall" }
  ].freeze
end
