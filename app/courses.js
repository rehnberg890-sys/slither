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
 {key:"co",n:264,name:"Colombia",cc:"co",place:7196,locale:"es",lang:"Spanish"},
 {key:"ec",n:231,name:"Ecuador",cc:"ec",place:7512,locale:"es",lang:"Spanish"},
 {key:"pe",n:150,name:"Peru",cc:"pe",place:7513,locale:"es",lang:"Spanish"},
 {key:"pa",n:123,name:"Panama",cc:"pa",place:7003,locale:"es",lang:"Spanish"},
 {key:"id",n:248,name:"Indonesia",cc:"id",place:6966,locale:"id",lang:"Indonesian"},
 {key:"my",n:179,name:"Malaysia",cc:"my",place:7155,locale:"ms",lang:"Malay"},
 {key:"vn",n:180,name:"Vietnam",cc:"vn",place:6847,locale:"vi",lang:"Vietnamese"},
 {key:"ph",n:90,name:"Philippines",cc:"ph",place:6873,locale:"en"},
 {key:"lk",n:88,name:"Sri Lanka",cc:"lk",place:7077,locale:"en"},
 {key:"ke",n:104,name:"Kenya",cc:"ke",place:7042,locale:"en"},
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
 {key:"sal-es",n:12,name:"Spain",cc:"es",place:6774,locale:"es",lang:"Spanish",kind:"sal",taxon:26718,checked:false},
 {key:"sal-ca",n:25,name:"Canada",cc:"ca",place:6712,locale:"en",kind:"sal",taxon:26718,checked:false},
 {key:"sal-gt",n:37,name:"Guatemala",cc:"gt",place:6940,locale:"es",lang:"Spanish",kind:"sal",taxon:26718,checked:false},
 {key:"sal-hn",n:38,name:"Honduras",cc:"hn",place:6929,locale:"es",lang:"Spanish",kind:"sal",taxon:26718,checked:false},
 {key:"sal-pa",n:15,name:"Panama",cc:"pa",place:7003,locale:"es",lang:"Spanish",kind:"sal",taxon:26718,checked:false},
 {key:"sal-co",n:16,name:"Colombia",cc:"co",place:7196,locale:"es",lang:"Spanish",kind:"sal",taxon:26718,checked:false},
 {key:"sal-it",n:20,name:"Italy",cc:"it",place:6973,locale:"it",lang:"Italian",kind:"sal",taxon:26718,checked:false},
 {key:"sal-fr",n:13,name:"France",cc:"fr",place:6753,locale:"fr",lang:"French",kind:"sal",taxon:26718,checked:false},
 {key:"sal-de",n:9,name:"Germany",cc:"de",place:7207,locale:"de",lang:"German",kind:"sal",taxon:26718,checked:false},
 {key:"sal-pt",n:10,name:"Portugal",cc:"pt",place:7122,locale:"pt",lang:"Portuguese",kind:"sal",taxon:26718,checked:false},
 {key:"sal-kr",n:10,name:"South Korea",cc:"kr",place:6891,locale:"ko",lang:"Korean",kind:"sal",taxon:26718,checked:false}
];
})(typeof window!=="undefined"?window:globalThis);
