# UPSC Study Hub

## 🧾 Product Requirements Document (PRD)

### 1. **Product Overview**

**Product Name:** *UPSC Current Affairs Knowledge Manager (CAKM)*
**Goal:** To help UPSC aspirants systematically collect, analyze, and track daily newspaper articles, linking them to the UPSC syllabus and visualizing their learning progress through an analytics dashboard.

**Primary Users:**

* UPSC aspirants who read newspapers and want to store structured analysis.
* Optional: Mentors or peers (future multi-user expansion).

**Core Value Proposition:**
Transform unstructured newspaper reading into a structured, searchable, and analytics-backed current affairs repository that integrates with UPSC GS Papers, Prelims facts, and static syllabus components.

---

### 2. **Key Objectives**

1. Enable users to **record and categorize** each news article systematically.
2. Provide a **dashboard** to track study habits and topic-wise trends.
3. Make revision easier by offering **filters, analytics, and export options**.
4. Optionally, integrate **AI-assisted tagging and summarization**.

---

### 3. **Feature Breakdown**

#### A. **Article Entry Module**

Users can add one entry per article with structured fields.

| Field                       | Type                 | Description                                       |
| --------------------------- | -------------------- | ------------------------------------------------- |
| **Date**                    | Date                 | When article was read/added                       |
| **Source**                  | Text                 | e.g., *The Hindu, Indian Express*                 |
| **Title / Topic**           | Text                 | Headline or main theme                            |
| **One-line Summary**        | Text                 | Core summary of the article                       |
| **GS Paper Mapping**        | Dropdown (GS1–GS4)   | Choose relevant GS Paper(s)                       |
| **Static Syllabus Mapping** | Multi-select         | e.g., “Federalism”, “Agriculture”, “Biodiversity” |
| **Detailed Analysis**       | Rich text / Markdown | Bullet points: causes, implications, way forward  |
| **Concept Explanation**     | Text                 | Explanation of key terms/concepts                 |
| **Prelims Pointers**        | Text                 | Factual notes, data, schemes                      |
| **Tags / Keywords**         | Multi-select         | User-defined (e.g., “IR”, “Environment”)          |
| **Relevance Rating**        | 1–5 slider           | How important the topic is                        |
| **Upload Image / PDF**      | Optional             | To attach a snapshot of the article               |

**User Flow:**

1. Click “Add New Article”
2. Fill in fields (manual or AI-assisted)
3. Save → stored in database → reflected in dashboard

---

#### B. **Dashboard & Analytics Module**

A personalized dashboard summarizing user’s learning activity.

##### 📅 **Tracker Section**

* **Total Articles Added**
* **Articles Added per Day (Streak Calendar)**
* **Time-based Graph:** Articles added over time
* **GS Paper Distribution:** Pie or bar chart by GS1–GS4
* **Static Topic Coverage:** Heatmap of static themes covered

##### 📈 **Topic Insights**

* Most frequent topics/tags
* Top 10 cited static syllabus themes
* Keyword cloud (auto-generated from entries)
* “Emerging Issues” — trending tags over last 7 days

##### 🧠 **Prelims Insights**

* Total number of prelims facts added
* Breakdown by category (schemes, indices, geography, etc.)
* Option to export Prelims notes as PDF or CSV

##### 🗂 **Mains Insights**

* Issues count by GS paper
* Cross-linking between current issues and static topics
* “Most Analyzed Themes” leaderboard

##### ⏱ **Engagement Tracker**

* Active Days / Streaks
* Average articles per week
* Relevance-weighted engagement score

---

#### C. **Search & Filter System**

Users can quickly retrieve previous notes.

**Filters:**

* GS Paper
* Date Range
* Topic / Tag
* Source
* Relevance Rating
* Static Syllabus Theme

**Search:**
Full-text search on title, summary, or analysis.

---

#### D. **AI Assistance (Optional but Recommended)**

* **Auto-summarization:** Extract one-line summary from pasted text.
* **Auto-GS Mapping:** Suggest GS paper and static theme based on content.
* **Concept Explainer:** Generate short definitions for technical terms.
* **Trend Analysis:** Weekly “Insight Report” summarizing top themes.

---

#### E. **User Experience Features**

* **Responsive UI:** Works on desktop, tablet, and mobile.
* **Dark Mode:** For readability during late-night study.
* **Autosave Drafts:** While typing article notes.
* **Export Options:** Export filtered entries to PDF, CSV, Markdown.
* **Backup & Sync:** Cloud sync (Firebase / Supabase).

---

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://gsit.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/9ced6755-486e-4a90-8c4f-53cf31c10a78).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
