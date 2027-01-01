# AI skills for the humanities and social sciences

Seven short units and a project for research and study, by Tobias Blanke, University of Amsterdam. Each unit takes about 45 minutes, works on its own and needs no programming.

| Unit | Page |
|---|---|
| Find and collect | `find.html` |
| Read | `read.html` |
| Look | `look.html` |
| Interpret | `interpret.html` |
| Ask | `ask.html` |
| Code | `code.html` |
| Answer for it | `answer.html` |
| Bringing it all together (project) | `project.html`, and `own.html` for a second round with the student’s own material |

Every page works for groups and for one person alone, with a switch at the top. `notes.js` and `notes.css` belong to all pages. They hold the two switches (together or alone, on the page or in a document) and save the notes of a student in the browser (localStorage), without an account or a server. `project.js` holds the steps of the two project pages. `notes.html` shows all notes and can download, load and delete them. Pasted texts, such as the comments in `code.html` and the post in `read.html`, are not saved, but the answers of the chatbot are.

`index.html` is the home page. All units share one case, an open archive under pressure. The folder `worksheets` has two Word files for each page, one for a group and one for a person alone, with only the parts that students write themselves. There is no build step for the pages, and what students type stays in their browser.

The photograph in `look.html` is number 67 in T. W. Koch, *War Libraries and Allied Studies* (New York, 1918), by Underwood & Underwood. It is in the public domain, and the cut-out comes from Internet Archive Book Images. The page names the book only in step 4, because students first describe the picture without it. The captions in `project.html` come from the list of illustrations in the same book.

Website: https://goto4711.github.io/ai-skills-ssh/
