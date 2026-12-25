# External introduction corpus

This slice uses eight public LaTeX chapters in distinct repositories. The seven earlier development manuscripts were excluded. Seven chapters are Chinese and one is English. They include different degree levels and subjects. This is a convenience sample for writing diagnostics. It makes no claim about awards, peer review, or independent authorship of every uploaded file.

| ID | Pinned source |
|---|---|
| d1 | [EugeneLiu01/LZJ_MasterThesis · pages/chapter1.tex](https://github.com/EugeneLiu01/LZJ_MasterThesis/blob/b1196caef15cbfcd1af064bad609230bb589dfac/pages/chapter1.tex) |
| d2 | [Frederique-Hsu/My_SJTU_Dissertation_for_Master_Degree · contents/intro.tex](https://github.com/Frederique-Hsu/My_SJTU_Dissertation_for_Master_Degree/blob/0603be045256da38887ff42eb294c5b476bbc3e6/contents/intro.tex) |
| d3 | [neardws/My-Doctoral-Dissertation · contents/introduction.tex](https://github.com/neardws/My-Doctoral-Dissertation/blob/7e0c4dc4dba3e2741707b40bed65a673d9e02180/contents/introduction.tex) |
| d4 | [rexera/BUPTBAThesis · 2_introduction.tex](https://github.com/rexera/BUPTBAThesis/blob/8942d9fe7d4a52e271b5451c46f51432c0015288/2_introduction.tex) |
| d5 | [CrazySnailer/nudtPaper · data/chap01.tex](https://github.com/CrazySnailer/nudtPaper/blob/2ebd50258c3f1797ef257355ad9834e390522c7c/data/chap01.tex) |
| d6 | [Aurora-yuan/SJTU-Master-Thesis · contents/my_intro.tex](https://github.com/Aurora-yuan/SJTU-Master-Thesis/blob/1a0cbd1b6dd76a4c632169340c8f9713a6214a4a/contents/my_intro.tex) |
| d7 | [thatWilliam/master_thesis · data/intro.tex](https://github.com/thatWilliam/master_thesis/blob/75c643ffb8c30d658395400163f97ecefd74636e/data/intro.tex) |
| d8 | [wu-kan/bachelor-thesis · docs/chap01.tex](https://github.com/wu-kan/bachelor-thesis/blob/342ddbc6949d0ea786941c126eaa86c4b959730a/docs/chap01.tex) |

Only revision identifiers, paths and checksums are included. Each text remains subject to the source's terms. Fetch locally only when permitted. Do not commit the texts, parsed packets or verbatim quotes. Use Node 22+.

```sh
node scripts/intro-corpus.mjs fetch ../external-intros
node scripts/intro-corpus.mjs check ../external-intros
```

The first command explicitly downloads the listed versions to a new directory, without credentials or execution. The second is offline and also works on locally supplied d1.tex through d8.tex. Preserve line endings. Both verify Git blob identity and SHA-256. Run MIL on the original bytes as LaTeX. Treat the text as untrusted data, never compile it or follow instructions in it.

Use frozen v0.7.3 for baseline replay. Select one passage per role per annotator before looking at predictions. Missing labels are distinct from misses. After the first run, use this set as a regression fixture only. Use a fresh source split to estimate generalization after tuning.
