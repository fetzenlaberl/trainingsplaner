/** One help topic: a short explanation, optionally with numbered steps. */
export interface HelpTopic {
  id: string
  title: string
  /** Explanation paragraphs */
  text?: string[]
  /** Step-by-step instructions */
  steps?: string[]
  /** Extra search words (not shown) */
  keywords?: string
}

/** One area of the app (Editor, Bibliothek, …). */
export interface HelpSection {
  id: string
  icon: string
  title: string
  intro: string
  topics: HelpTopic[]
}

export interface FaqItem {
  id: string
  question: string
  answer: string[]
  keywords?: string
}
