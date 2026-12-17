# Using study books legally and fairly

*This is practical guidance, not legal advice. Laws differ between countries and your university's rules may be stricter. When in doubt, ask your lecturer or your university's study department.*

## The short version
| ✅ Fine | ❌ Not fine |
|---|---|
| Making books from materials you received for **your own** courses, for **your own** study | Sharing, uploading, selling or publishing the books (a public link, a shared drive, a class group, a website) |
| Keeping them on your own devices and cloud storage | Putting lecturers' slides, tasks, data or the books into a public repository |
| Using this repository's code, template and design (MIT) | Handing in text from a book as your own work |
| Publishing your own improvements to the tools | Ignoring a lecturer's or university's explicit ban on copying their materials or using AI tools with them |

## Why private use is generally fine
Lecture slides, seminar tasks and workbooks are protected by copyright: they belong to your lecturers or the university. Most European laws allow a person to make a copy of a work **for their own private use, for a purpose that is neither directly nor indirectly commercial**, without asking the author. In Slovakia this is § 42 of the Copyright Act (Act No. 185/2015 Coll., [text](https://www.slov-lex.sk/pravne-predpisy/SK/ZZ/2015/185/)); the EU allows the same exception (InfoSoc Directive 2001/29/EC, Art. 5(2)(b)). The copy must come from a **lawful source** — materials your lecturer gave you are one.

A study book is more than a copy (it is rewritten, explained and extended), but it still contains the lecturers' work: their structure, definitions, tasks and data. That is why it stays private.

## Why sharing is not
Distributing copies or making them available to others needs the author's consent. A book with every seminar task word for word and the lecture's content is exactly that, even if it is free and even if only your classmates get it. It can also break your university's rules on materials and on academic integrity.

## Plagiarism and AI
- A book is a study aid. If a course asks for **your own** work (an essay, a seminar paper, a thesis, a take-home exam), write it yourself; text from a book is not yours to hand in, and in most universities submitting AI-generated text as your own is plagiarism.
- Some courses forbid AI tools or uploading course materials to online services. Check the course rules and your university's AI policy; follow the stricter one.
- The template keeps the books honest: every cover and footer says *personal study notes – not for distribution*; facts from the web are named and dated; solutions the AI worked out are listed in its report so you can compare them with the seminar.

## Your data and the AI service
Running the system sends the contents of your materials to Anthropic's service for processing. Read the privacy settings of your account (Claude app) or the terms of the Console (API). Don't put other people's personal data (classmates' names, grades) into the study folder.

## This repository
- Contains **no** course materials, books or data from any course. The demo data are made up (CC0).
- Code, template and design: MIT License.
- Not affiliated with or endorsed by Anthropic.

## The simulators (SheetLab and StatLab)
SheetLab and StatLab let students practise the formulas of spreadsheet programs such as Microsoft Excel and the commands of Stata. They are independent, open-source teaching tools, written from scratch, and they are **not affiliated with, endorsed by or sponsored by Microsoft or StataCorp LLC**. How they stay clear of both companies' rights:

- **No vendor code or files.** They contain no code, help files, manuals, dialog files, icons, logos, fonts or screenshots of either program. They are plain JavaScript written for these projects.
- **Own texts.** Function descriptions, argument help, dialog titles and notes, error explanations and every exercise text are written for these projects, not copied from the vendors' help or manuals.
- **Only what has to match.** Function names, formula syntax, command names and options, menu paths, dialog field labels and the layout of output tables follow the real programs, because that is what students must learn and recognise. These are functional elements: in the EU the Court of Justice held that the functionality of a program, its programming language and its data file formats are not protected by copyright (*SAS Institute v World Programming*, C-406/10, 2 May 2012), while copying a user manual's own expression can infringe — which is why the texts are original. In the US, a program's menu command hierarchy was held to be an uncopyrightable method of operation (*Lotus v Borland*, 1st Cir. 1995). StatLab includes only the menu paths that lead to something it can do, not the program's full menu tree.
- **Different names and look.** The products are called SheetLab and StatLab, with their own logo and window title. "Excel" and "Stata" appear only to say what the exercises prepare for (nominative use), always with a trademark notice and a statement that there is no affiliation. Microsoft and Excel are trademarks of the Microsoft group of companies; Stata is a registered trademark of StataCorp LLC.
- **Free and non-commercial.** Nothing is sold, and the tools don't replace a licence: anyone who needs the real programs still needs them.
- **Patents.** We know of no patent that covers these features: they are long-established spreadsheet and statistics-package conventions, many decades old. No formal patent search has been done; if a rights holder believes something here infringes, open an issue and it will be changed or removed.
- **Your own comparisons.** The tests can compare the simulators with your own licensed copy of the programs (your own workbooks, your own Stata logs). Keep those files local; the `.gitignore` files already exclude them.
