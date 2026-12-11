// Snake groups and danger labels, shared by the app (browser) and tools/build-data.mjs (node).
// Rule order: per-species fix > course list (Costa Rica, Japan, Australia from the Snake Quiz) > genus lists > family.
// Checked genus by genus for all 18 country courses on 2026-12-03 against tools/venom-audit.csv (by Claude, not by a herpetologist).
// Costa Rica, Japan and Australia keep the Snake Quiz lists; World keeps its curated labels. Not a substitute for expert advice.
(function(G){
// Families and subfamilies by iNaturalist taxon id; wrong answers come from the same group.
const GROUP_IDS=[[30667,"viper"],[30403,"elapid"],[32080,"boa"],[67532,"boa"],[32288,"boa"],[329232,"boa"],[32404,"boa"],
 [32548,"blind"],[32435,"blind"],[145739,"blind"],[797518,"dipsadine"],[797520,"colubrine"],[1666446,"colubrine"],[532896,"natricine"],[1148893,"atractaspid"]];
const SEA=["Hydrophis","Laticauda","Emydocephalus","Aipysurus"];
function groupOf(name,anc){
 if(SEA.includes(name.split(" ")[0]))return "sea";
 // Gerrhopilidae (Asian worm snakes) is not in GROUP_IDS: they are blind snakes.
 if(name.split(" ")[0]==="Gerrhopilus")return "blind";
 for(const [id,g] of GROUP_IDS)if((anc||[]).includes(id))return g;
 return "colubrid";
}
// Rear-fanged colubrids with recorded deaths or life-threatening bites.
const DANGER_GEN=["Rhabdophis","Dispholidus","Thelotornis"];
// Atractaspididae: only stiletto snakes and the Natal black snake are dangerous; harlequin snakes are mildly venomous;
// the rest (centipede-eaters, quill-snouted snakes, purple-glossed snakes) are harmless to people.
const ATRACT_DANGER=["Atractaspis","Macrelaps"],ATRACT_MILD=["Homoroselaps"];
// Rear-fanged snakes with venom that is mild for people (local pain or swelling at most).
const MILD_GEN=["Toxicodryas","Micrelaps","Boiga","Oxybelis","Leptophis","Philodryas","Malpolon","Psammophis","Ahaetulla","Chrysopelea","Cerberus","Leptodeira","Imantodes",
 "Trimorphodon","Hypsiglena","Coniophanes","Conophis","Clelia","Xenodon","Hydrodynastes","Thamnodynastes","Tachymenis","Psammodynastes","Homalopsis",
 "Enhydris","Telescopus","Macroprotodon","Rhamphiophis","Erythrolamprus","Heterodon","Dryophiops","Fordonia","Myron","Hemirhagerrhis","Dipsina",
 "Psammophylax","Amplorhinus","Crotaphopeltis","Oxyrhopus","Apostolepis","Tomodon","Helicops","Pseudoboa",
 "Siphlophis","Boiruna","Rhinobothryum","Dryophylax","Lycodryas","Langaha",
 // Mud snakes (Homalopsidae) and African tree snakes: rear-fanged, mild for people.
 "Gerarda","Cantoria","Erpeton","Hypsiscopus","Subsessor","Ferania","Dipsadoboa","Myrrophis",
 // Other rear-fanged snakes found in the December 2026 batch (China, Namibia, Angola).
 "Pseudagkistrodon","Pythonodipsas","Rhamnophis","Kladirostratus"];
// Species-level fixes found in the audit (filled in below as needed).
const FIX={};
// Phalotris (South America) has caused severe bites in people despite being a dipsadine.
const DANGER_GEN2=["Phalotris"];
function venomOf(key,sci,grp,QC){
 const gen=sci.split(" ")[0],q=QC&&QC[key];
 if(FIX[sci])return FIX[sci];
 if(grp==="atractaspid")return ATRACT_DANGER.includes(gen)?"v":ATRACT_MILD.includes(gen)?"m":"h";
 if(q&&q.venom)return q.venom.includes(gen)?"v":(q.mild||[]).includes(sci)?"m":"h";
 if(["viper","elapid","sea"].includes(grp)||DANGER_GEN.includes(gen))return "v";
 if(DANGER_GEN2.includes(gen))return "v";
 return MILD_GEN.includes(gen)?"m":"h";
}
// Salamanders: no "dangerous" label. Newts and fire salamanders carry skin toxins (tetrodotoxin, samandarin),
// so they are "mild": safe to look at, not safe to lick, eat or handle with cuts on your hands.
const SAL_TOXIC_GEN=["Taricha","Notophthalmus","Salamandra","Pleurodeles","Cynops","Paramesotriton","Tylototriton","Echinotriton","Triturus","Lissotriton","Ichthyosaura","Calotriton","Euproctus","Neurergus","Pachytriton","Hypselotriton","Liangshantriton","Salamandrina","Lyciasalamandra","Ommatotriton"];
function salToxinOf(sci){return SAL_TOXIC_GEN.includes(sci.split(" ")[0])?"m":"h"}
G.SLITHER_VENOM={GROUP_IDS,groupOf,venomOf,DANGER_GEN,MILD_GEN,salToxinOf};
})(typeof window!=="undefined"?window:globalThis);
