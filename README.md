# AI skills for the humanities and social sciences

Eight short units and a project for research and study, by the [Deep Culture project](https://deep-culture.org/), University of Amsterdam. Each unit takes about 45 minutes, works on its own and needs no programming.

| Unit | Page |
|---|---|
| Find and collect | `find.html` |
| Read | `read.html` |
| Look | `look.html` |
| Analyse | `analyse.html` |
| Interpret | `interpret.html` |
| Ask | `ask.html` |
| Code | `code.html` |
| Answer for it | `answer.html` |
| Bringing it all together (project) | `project.html`, and `own.html` for a second round with the student’s own material |

The second part is a course for independent work, *Digital research with a chatbot*. Students choose a question and a collection of their own and study it with two or three of eight methods. They try each method with our data first. It has its own folder `course/`, with its own tables, pictures and worksheets, and shares only `notes.js`, `notes.css` and `notes.html` with the units.

| Part | Page |
|---|---|
| Overview, for lecturers, sources and rights | `course/index.html` |
| 1. The collection | `course/collection.html` |
| 2. Words over time | `course/words.html` |
| 3. Topics, critically | `course/topics.html` |
| 4. People and places | `course/names.html` |
| 5. Networks | `course/networks.html` |
| 6. Tone | `course/tone.html` |
| 7. Pictures | `course/pictures.html` |
| 8. Similar texts | `course/similar.html` |
| Your own study, the page that goes through the whole course | `course/project.html` |
| Help with making and checking a CSV table | `course/table.html` |
| The files and prompts in one folder, for Copilot and similar programs | `course/folder.html` and `course/digital-research-with-a-chatbot.zip` |

The course uses `course/course.js` and `course/course.css`, the table `course/data/hearings.csv` (20 hearings of the US Congress about computers), and the pictures `course/img/ai-*.jpg` from Wikimedia Commons. The files `course/img/picture-*.jpg` are the same pictures with their number in a white strip, and the pictures `course/img/chatbot-*.png` come from our tests in UvA AI Chat. The overview lists all sources with their licences. A page loads a table only when a student needs it.

Every page works for groups and for one person alone, with a switch at the top. `notes.js` and `notes.css` belong to all pages. They hold the two switches (together or alone, on the page or in a document) and save the notes of a student in the browser (localStorage), without an account or a server. `project.js` holds the steps of the two project pages. `analyse.js` counts the words, reads the table of places, measures the pictures and calculates the topics. It uses `book.js` with the text of the book, `map.js` with the outlines of countries (Natural Earth, public domain) and the twelve pictures `img/book-*.jpg` from the same book. `notes.html` shows all notes and can download, load and delete them. Pasted texts, such as the comments in `code.html` and the post in `read.html`, are not saved, but the answers of the chatbot are.

`index.html` is the home page. All units use the Internet Archive, as their case or for their material. The folder `worksheets` has two Word files for each page, one for a group and one for a person alone, with only the parts that students write themselves. There is no build step for the pages, and what students type stays in their browser.

The photograph in `look.html` is number 67 in T. W. Koch, *War Libraries and Allied Studies* (New York, 1918), by Underwood & Underwood. It is in the public domain, and the cut-out comes from Internet Archive Book Images. The page names the book only in step 4, because students first describe the picture without it. The captions in `project.html` come from the list of illustrations in the same book, and the text in `book.js` from the scan at archive.org/details/warlibrariesalli00koch. We divided it into passages of about 130 words, without headings and captions.

Website: https://goto4711.github.io/ai-skills-ssh/
