// Courses: one per country (iNaturalist place id and name locale), plus the curated World list.
// Shared by the app and tools/build-data.mjs.
(function(G){
G.SLITHER_COURSES=[
 {key:"cr",n:144,name:"Costa Rica",cc:"cr",place:6924,locale:"es",lang:"Spanish"},
 {key:"us",n:198,name:"United States",cc:"us",place:1,locale:"en"},
 {key:"mx",n:391,name:"Mexico",cc:"mx",place:6793,locale:"es",lang:"Spanish"},
 {key:"br",n:375,name:"Brazil",cc:"br",place:6878,locale:"pt-BR",lang:"Portuguese"},
 {key:"au",n:157,name:"Australia",cc:"au",place:6744,locale:"en"},
 {key:"jp",n:42,name:"Japan",cc:"jp",place:6737,locale:"ja",lang:"Japanese"},
 {key:"in",n:280,name:"India",cc:"in",place:6681,locale:"en"},
 {key:"th",n:218,name:"Thailand",cc:"th",place:6967,locale:"th",lang:"Thai"},
 {key:"za",n:116,name:"South Africa",cc:"za",place:6986,locale:"en"},
 {key:"es",n:11,name:"Spain",cc:"es",place:6774,locale:"es",lang:"Spanish"},
 {key:"fr",n:16,name:"France",cc:"fr",place:6753,locale:"fr",lang:"French"},
 {key:"gr",n:23,name:"Greece",cc:"gr",place:7094,locale:"el",lang:"Greek"},
 {key:"ru",n:38,name:"Russia",cc:"ru",place:7161,locale:"ru",lang:"Russian"},
 {key:"cn",n:296,name:"China",cc:"cn",place:6903,locale:"zh-CN",lang:"Chinese"},
 {key:"sa",n:26,name:"Saudi Arabia",cc:"sa",place:7358,locale:"ar",lang:"Arabic"},
 {key:"na",n:70,name:"Namibia",cc:"na",place:7140,locale:"en"},
 {key:"ao",n:69,name:"Angola",cc:"ao",place:7100,locale:"pt",lang:"Portuguese"},
 {key:"world",n:309,name:"the World",short:"World",cc:null}
];
// Salamanders (iNaturalist order Caudata, taxon 26718): same idea, one course per country.
// Keys start with "sal-" so they never share progress or data files with the snake course of the same country.
G.SLITHER_SAL_COURSES=[
 {key:"sal-us",n:233,name:"United States",cc:"us",place:1,locale:"en",kind:"sal",taxon:26718,checked:false},
 {key:"sal-mx",n:124,name:"Mexico",cc:"mx",place:6793,locale:"es",lang:"Spanish",kind:"sal",taxon:26718,checked:false},
 {key:"sal-cr",n:33,name:"Costa Rica",cc:"cr",place:6924,locale:"es",lang:"Spanish",kind:"sal",taxon:26718,checked:false},
 {key:"sal-jp",n:50,name:"Japan",cc:"jp",place:6737,locale:"ja",lang:"Japanese",kind:"sal",taxon:26718,checked:false},
 {key:"sal-cn",n:68,name:"China",cc:"cn",place:6903,locale:"zh-CN",lang:"Chinese",kind:"sal",taxon:26718,checked:false},
 {key:"sal-es",n:12,name:"Spain",cc:"es",place:6774,locale:"es",lang:"Spanish",kind:"sal",taxon:26718,checked:false}
];
})(typeof window!=="undefined"?window:globalThis);
