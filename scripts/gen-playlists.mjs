// Curated playlists. Items are listed [releaseId, note|null]; generate-data.mjs sorts each list by release date
// (stable, so ties keep the order written here), so every playlist runs in release order.
export const playlists = [
{
  id: "roots-of-thrash",
  title: "Roots of Thrash",
  description: "What the Big Four and the Bay Area kids had spinning: heavy riffs, British speed, punk spite and Satan. In release order.",
  items: [
    ["black-sabbath-paranoid", "Start with Iommi. Every palm-muted chug on this list owes him rent."],
    ["deep-purple-deep-purple-in-rock", "Blackmore attacks, Gillan shrieks, and 'Speed King' announces the pace to beat."],
    ["budgie-never-turn-your-back-on-a-friend", "Welsh power trio whose 'Breadfan' Metallica later borrowed and barely had to speed up."],
    ["judas-priest-sad-wings-of-destiny", "Two guitars trading jabs under Halford's siren. 'Victim of Changes' is the lesson."],
    ["ramones-ramones", "Downstrokes all the way. Thrash rhythm players learned their wrist work somewhere."],
    ["motorhead-overkill", "Philthy Animal's double kick on the title track is where the galloping turns into flooring it."],
    ["diamond-head-lightning-to-the-nations", "Riffs that change gear mid-song. Metallica practically moved in, starting with 'Am I Evil?'."],
    ["iron-maiden-iron-maiden", "Steve Harris up front, Di'Anno snarling, and songs like 'Phantom of the Opera' with many rooms."],
    ["venom-welcome-to-hell", "Badly played, badly recorded and thrilling. 'Witching Hour' is thrash before thrash had a name."],
    ["misfits-earth-a-d-wolfs-blood", "Horror punk at a dead sprint. 'Green Hell' later turned up in Metallica's hands."],
    ["discharge-hear-nothing-see-nothing-say-nothing", "That pounding d-beat and a wall of distortion, borrowed by punks and metalheads alike."],
    ["mercyful-fate-melissa", "King Diamond's falsetto is optional to love. Those twisting riffs in 'Evil' are not."]
  ]
},
{
  id: "big-four-1983-1988",
  title: "The Big Four, 1983–1988",
  description: "Metallica, Slayer, Megadeth and Anthrax in their first great run, shoving each other faster. In release order.",
  items: [
    ["metallica-kill-em-all", "'Whiplash' and 'Seek and Destroy': the starting pistol, played by people in a hurry."],
    ["slayer-show-no-mercy", "Maiden gallop with horns on. 'Black Magic' is the first sign of real trouble."],
    ["anthrax-fistful-of-metal", "Neil Turbin wails, Scott Ian chugs. 'Metal Thrashing Mad' and 'Deathrider' show the engine."],
    ["slayer-haunting-the-chapel", "Short and crucial: 'Chemical Warfare' is where Lombardo takes off and Slayer turns evil properly."],
    ["slayer-hell-awaits", "Backwards chanting, long winding songs and a fog of reverb. The last time Slayer sprawled."],
    ["metallica-ride-the-lightning", "'Fight Fire with Fire' flattens, then 'Fade to Black' proves thrash can do sorrow."],
    ["megadeth-killing-is-my-business-and-business-is-good", "A jazz-fusion drummer, a furious Mustaine and no budget. Frantic in the best way."],
    ["anthrax-spreading-the-disease", "Joey Belladonna arrives and Anthrax gets a singer with air under him. 'Madhouse' proves it."],
    ["metallica-master-of-puppets", "'Battery' to 'Damage, Inc.' with Cliff Burton's 'Orion' in between. Peak of the run."],
    ["megadeth-peace-sells-but-whos-buying", "Ellefson's bass hook, Poland's slippery leads and Mustaine's sneer. Their personality arrives whole."],
    ["slayer-reign-in-blood", "Rick Rubin strips the fog off. 'Angel of Death' starts and you do not breathe until the rain."],
    ["anthrax-among-the-living", "Gang shouts, Stephen King and Judge Dredd. 'Caught in a Mosh' is the pit in song form."],
    ["megadeth-so-far-so-good-so-what", "Murky mix, great moments: 'In My Darkest Hour' is Mustaine at his most wounded."],
    ["slayer-south-of-heaven", "Slayer hits the brakes and finds menace there. The title track creeps instead of charging."],
    ["metallica-and-justice-for-all", "The bass has gone missing, and 'Blackened' and 'One' survive the surgery anyway."]
  ]
},
{
  id: "bay-area-thrash",
  title: "Bay Area Thrash",
  description: "The scene around San Francisco, where the riffs were crunchy and the pits were hostile. In release order.",
  items: [
    ["metallica-ride-the-lightning", "The Los Angeles transplants show the neighbors how big this music can get."],
    ["exodus-bonded-by-blood", "Gary Holt's riffs and Paul Baloff's lunatic bark. This is what the pit sounded like."],
    ["possessed-seven-churches", "High school kids play so hard that death metal falls out. Try 'The Exorcist'."],
    ["testament-the-legacy", "The scene's best combination of chug, melody and lead guitar, straight out of the gate."],
    ["death-angel-the-ultra-violence", "Absurdly young and already tricky. 'Kill as One' is the one to yell along with."],
    ["heathen-breaking-the-silence", "Real singing over twin-guitar precision, for anyone who likes thrash with its Maiden showing."],
    ["exodus-pleasures-of-the-flesh", "Steve Souza takes over from Baloff, yapping and snarling. Holt's right hand never blinks."],
    ["testament-the-new-order", "'Into the Pit' is a set of instructions. Follow them carefully."],
    ["vio-lence-eternal-nightmare", "Second-wave speed with no manners. The guitars are a buzz saw and the vocals worse."],
    ["forbidden-forbidden-evil", "High notes, hard turns and a young Paul Bostaph making everyone else look slow."],
    ["testament-practice-what-you-preach", "Cleaner, groovier and more serious, with Skolnick's jazz habit starting to peek through."],
    ["vio-lence-oppressing-the-masses", "Better chops, same bad temper. A late, overlooked blast from the second wave."]
  ]
},
{
  id: "teutonic-thrash",
  title: "Teutonic Thrash",
  description: "Kreator, Sodom and Destruction, plus Tankard holding the beers. German thrash, rougher and nastier, in release order.",
  items: [
    ["destruction-sentence-of-death", "Where the German attack gets its legs: thin, frantic and full of Sifringer's crooked riffs."],
    ["sodom-in-the-sign-of-evil", "Barely in control, which is the appeal. Black metal filed this one away for later."],
    ["kreator-endless-pain", "Three teenagers from Essen play as though the studio clock is on fire."],
    ["destruction-infernal-overkill", "The riff writing jumps a level. Play 'Invincible Force' and count the corners."],
    ["sodom-obsessed-by-cruelty", "Murk, clatter and growling. Not the place to start, very much the place to wallow."],
    ["kreator-pleasure-to-kill", "The fastest, meanest thing here. 'Riot of Violence' hands Ventor the mic to great effect."],
    ["tankard-zombie-attack", "The comic relief, and a better gallop than the drinking jokes would suggest."],
    ["kreator-terrible-certainty", "Sharper riffs and a second guitarist. The chaos starts marching in formation."],
    ["sodom-persecution-mania", "Sodom learns to swing the hammer straight. The Motörhead cover shows the bloodline."],
    ["sodom-agent-orange", "Angelripper's Vietnam fixation peaks, with choruses big enough for a festival field."],
    ["kreator-extreme-aggression", "Lean, punchy and clearly recorded. The title track does exactly what it promises."],
    ["kreator-coma-of-souls", "Melody creeps into the leads while Petrozza keeps spitting. A fine place to end the decade."]
  ]
},
{
  id: "nwobhm-essentials",
  title: "NWOBHM Essentials",
  description: "The New Wave of British Heavy Metal: denim, patches, small labels and huge ambitions. In release order.",
  items: [
    ["saxon-saxon", "A band still finding itself, but 'Stallions of the Highway' already has the bikes revving."],
    ["iron-maiden-the-soundhouse-tapes", "Three songs, cheaply cut, that made record companies pick up the phone. 'Prowler' kicks."],
    ["saxon-wheels-of-steel", "Biff Byford sings about bikes, trains and planes. '747' is the singalong."],
    ["iron-maiden-iron-maiden", "Scrappier than what followed, and some of us like it that way. 'Running Free' swaggers."],
    ["girlschool-demolition", "Tough, fast rock and roll with Motörhead's friendship and none of the fuss."],
    ["tygers-of-pan-tang-wild-cat", "Jess Cox's shout and Robb Weir's rough guitar, before the lineup got polished."],
    ["diamond-head-lightning-to-the-nations", "Sold in a plain sleeve, stuffed with better riffs than bands with real budgets."],
    ["angel-witch-angel-witch", "Gloomy, occult and catchy. Kevin Heybourne's title track is a pub full of raised fists."],
    ["raven-rock-until-you-drop", "The Gallagher brothers play like the amps are chasing them. Athletic rock, they called it."],
    ["tank-filth-hounds-of-hades", "Algy Ward barks, Fast Eddie Clarke produces, and the Motörhead grime comes free."],
    ["iron-maiden-the-number-of-the-beast", "Bruce Dickinson walks in and the underground scene goes to the arenas."],
    ["saxon-power-and-the-glory", "Nigel Glockler drives harder and the Yorkshiremen sound built for big American rooms."]
  ]
},
{
  id: "crossover",
  title: "Crossover: Hardcore Meets Thrash",
  description: "Short hair meets long hair in the same pit: hardcore bands grabbing metal riffs and thrashers stealing punk speed. In release order.",
  items: [
    ["black-flag-damaged", "Rollins joins, Ginn's guitar curdles, and 'Rise Above' gives everybody something to shout."],
    ["bad-brains-bad-brains", "Faster and tighter than anyone had a right to be. 'Banned in D.C.' still scorches."],
    ["discharge-hear-nothing-see-nothing-say-nothing", "The beat every crossover drummer keeps in a back pocket, delivered without a smile."],
    ["suicidal-tendencies-suicidal-tendencies", "Mike Muir rants about wanting one Pepsi. Skate punks and metalheads both claimed him."],
    ["dri-dealing-with-it", "Texans in transit, playing blur-speed songs and starting to let riffs take root."],
    ["sod-speak-english-or-die", "Anthrax members and Billy Milano being obnoxious on purpose. The riffs are enormous."],
    ["corrosion-of-conformity-animosity", "North Carolina punks with Sabbath in the blood. 'Loss for Words' is the bridge."],
    ["cro-mags-the-age-of-quarrel", "New York muscle: 'We Gotta Know' opens and the breakdowns do the rest."],
    ["agnostic-front-cause-for-alarm", "Skinhead hardcore gets metal guitars. 'The Eliminator' is the proof, and purists grumbled."],
    ["dri-crossover", "The album that handed the movement its name, with longer songs and thicker chug."],
    ["suicidal-tendencies-how-will-i-laugh-tomorrow-when-i-cant-even-smile-today", "Longer songs, real solos from Rocky George, and Muir still arguing with himself."],
    ["slayer-undisputed-attitude", "Slayer tips its cap to punk. Uneven, but it shows where the speed came from."]
  ]
},
{
  id: "birth-of-death-metal",
  title: "Birth of Death Metal",
  description: "From Possessed and Kreator to the swamps of Florida and the studios of Stockholm. In release order.",
  items: [
    ["possessed-seven-churches", "Jeff Becerra's growl, plus a closing song called 'Death Metal'. Case made."],
    ["kreator-pleasure-to-kill", "Thrash on the edge of collapse. Plenty of future growlers wore this one out."],
    ["death-scream-bloody-gore", "Chuck Schuldiner and Chris Reifert lay out the blueprint: gore, tremolo and no mercy."],
    ["death-leprosy", "Heavier and clearer. 'Pull the Plug' is the song to hand a newcomer."],
    ["obituary-slowly-we-rot", "Proof that death metal can crawl and still terrify. Tardy sounds barely human."],
    ["autopsy-severed-survival", "Sickly, loose and doomy, a welcome antidote to everyone chasing speed."],
    ["morbid-angel-altars-of-madness", "Speed, precision and solos from another planet. The bar goes way up."],
    ["entombed-left-hand-path", "Sweden answers with that buzzing pedal tone and songs with punk still in them."],
    ["deicide-deicide", "Benton's doubled vocals sound like a whole congregation of the wrong kind."],
    ["obituary-cause-of-death", "Fatter and sharper, with James Murphy's leads cutting clean through the sludge."],
    ["cannibal-corpse-eaten-back-to-life", "Splatter-movie lyrics over thrashy riffs. Subtlety leaves the building for good."],
    ["death-human", "Schuldiner gets brainy, with Cynic players in tow, and never looks back."]
  ]
},
{
  id: "black-grind-origins",
  title: "Black / Grind Origins",
  description: "Two ugly family trees from the same compost: Venom and Hellhammer's offspring on one side, grindcore on the other. In release order.",
  items: [
    ["venom-black-metal", "The name, the attitude and 'Countess Bathory'. Musicianship was never the point."],
    ["hellhammer-apocalyptic-raids", "Caveman riffs from Switzerland that sound better every year. 'Triumph of Death' wallows."],
    ["bathory-bathory", "One Swede turns Venom's party into something cold and lonely."],
    ["celtic-frost-to-mega-therion", "Hellhammer grown up and dressed for the opera, without losing the dirt."],
    ["napalm-death-scum", "Songs shrink to seconds and the drums turn into a solid sheet."],
    ["sarcofago-i-n-r-i", "Belo Horizonte goes further than almost anyone: blast, spikes and blasphemy."],
    ["mayhem-deathcrush", "Norway's first real shriek from the basement. Short, vile and very consequential."],
    ["carcass-reek-of-putrefaction", "Grind with a medical dictionary. Good luck making out a single word."],
    ["bathory-blood-fire-death", "Atmosphere and grandeur enter the picture, and black metal gets a horizon."],
    ["repulsion-horrified", "Fuzz bass, blast beats and horror films, the missing link between grind and death."],
    ["terrorizer-world-downfall", "The tightest thing on the grind side, thanks to Sandoval's machine-like feet."],
    ["bathory-hammerheart", "Quorthon leaves the screeching behind for slow hymns, and a second lineage starts."],
    ["mayhem-de-mysteriis-dom-sathanas", "The second wave's thesis: tremolo picking, cathedral gloom and a truly strange singer."]
  ]
},
{
  id: "thrash-goes-big-1990-1994",
  title: "Thrash Goes Big, 1990–1994",
  description: "The years thrash and its groove-heavy offspring hit the charts, some bands speeding up and others slowing down. In release order.",
  items: [
    ["anthrax-persistence-of-time", "The jokes stop. 'Got the Time', a Joe Jackson cover, is the sprint in a brooding set."],
    ["pantera-cowboys-from-hell", "Texas shows up with a tighter, meaner swing, and everyone else has to answer it."],
    ["megadeth-rust-in-peace", "'Holy Wars' and 'Hangar 18' back to back. Marty Friedman makes the impossible sound casual."],
    ["slayer-seasons-in-the-abyss", "'War Ensemble' tears out of the gate, then the title track shows Slayer can brood too."],
    ["sepultura-arise", "Morrisound crunch and Brazilian fury. 'Dead Embryonic Cells' is the one that bites."],
    ["metallica-metallica", "Bob Rock slows it down and blows it up. 'Sad but True' weighs a ton."],
    ["pantera-vulgar-display-of-power", "The point where groove stops being a detour and becomes the main road."],
    ["megadeth-countdown-to-extinction", "Tighter songs, radio polish and 'Symphony of Destruction'. Simpler, not dumber."],
    ["testament-the-ritual", "The melodic swing for the fences. Better than its reputation if you like solos."],
    ["anthrax-sound-of-white-noise", "John Bush brings grit and soul, and 'Only' is one hell of an introduction."],
    ["sepultura-chaos-a-d", "Speed traded for stomp. 'Refuse/Resist' sounds like a riot with a drummer."],
    ["pantera-far-beyond-driven", "Proof that something this hostile could top the American chart without softening anything."]
  ]
},
{
  id: "speed-kills-starter",
  title: "Speed Kills Starter",
  description: "Twelve albums to hear first, from Sabbath to Rust in Peace, mostly one per band because Metallica gets two. In release order.",
  items: [
    ["black-sabbath-paranoid", "Where the riff gets heavy. 'War Pigs' alone is an education."],
    ["judas-priest-sad-wings-of-destiny", "Twin guitars and Halford's full range, before the leather. 'The Ripper' is three minutes of theater."],
    ["motorhead-ace-of-spades", "Lemmy's bass as a weapon. Play the title track, then keep going."],
    ["venom-black-metal", "Sloppy, loud and hugely fun. Every extreme band raided this shed."],
    ["iron-maiden-the-number-of-the-beast", "Galloping bass, harmony guitars and Dickinson's air-raid voice. 'Hallowed Be Thy Name' seals it."],
    ["metallica-ride-the-lightning", "The quickest way to learn that thrash has brains. 'Creeping Death' for the fist."],
    ["exodus-bonded-by-blood", "Metallica's rowdy neighbors, with less polish and more broken furniture."],
    ["metallica-master-of-puppets", "Eight songs, long and exact. The title track is the riff exam."],
    ["slayer-reign-in-blood", "Under half an hour. Clear the schedule anyway, you will want it twice."],
    ["kreator-pleasure-to-kill", "The German correction for anyone who thinks American thrash got violent enough."],
    ["anthrax-among-the-living", "New York's mosh manual, and proof that fast music can grin."],
    ["megadeth-rust-in-peace", "The finish line: dizzying guitar work that still sticks in your head."]
  ]
},
{
  id: "doom-low-and-slow",
  title: "Doom: Low and Slow",
  description: "The other direction. Same Sabbath roots, a fraction of the speed, twice the weight. In release order.",
  items: [
    ["black-sabbath-black-sabbath", "Rain, a bell and three notes Iommi could have built a whole career on."],
    ["black-sabbath-master-of-reality", "Strings slacked, everything thicker. 'Into the Void' is the doom starter kit."],
    ["witchfinder-general-death-penalty", "Midlands Sabbath devotees with rougher edges and a sleeve that caused a fuss."],
    ["trouble-psalm-9", "Twin-guitar gloom from Chicago, and Eric Wagner wailing scripture like he means it."],
    ["pentagram-relentless", "Bobby Liebling's haunted croon over riffs that had waited years for a proper album."],
    ["candlemass-epicus-doomicus-metallicus", "Sweden goes operatic and enormous. 'Solitude' is where to drop the needle."],
    ["saint-vitus-born-too-late", "Wino joins, Dave Chandler's fuzz sags, and punk label SST puts it out anyway."],
    ["candlemass-nightfall", "Messiah Marcolin's huge vibrato takes over. 'Bewitched' is doom you can sing."],
    ["cathedral-forest-of-equilibrium", "Lee Dorrian quits grinding and slows down until the riffs nearly stop moving."],
    ["paradise-lost-gothic", "Death growls, orchestration and a woman's voice: the gloom gets velvet curtains."],
    ["sleep-sleeps-holy-mountain", "Matt Pike's amps cooking, Sabbath worship with no apology. 'Dragonaut' rides."]
  ]
},
{
  id: "norwegian-black-metal",
  title: "Norway and the Second Wave",
  description: "Tremolo picking, frostbitten production and shrieks from a small Norwegian scene that changed extreme metal's sound. In release order.",
  items: [
    ["mayhem-deathcrush", "The rough draft: thrashier than what followed, with Euronymous's nasty tone already in place."],
    ["darkthrone-a-blaze-in-the-northern-sky", "Death metal skin half shed. Long songs, cold riffs and Celtic Frost grunts."],
    ["burzum-burzum", "One-man murk built on repetition, with a shriek that sounds far off and freezing."],
    ["immortal-pure-holocaust", "A blur of blasting and tremolo that turns speed into a snowstorm."],
    ["darkthrone-transilvanian-hunger", "One riff, one beat, hypnosis. The thinnest production here and the most copied."],
    ["emperor-in-the-nightside-eclipse", "Keyboards go symphonic without smothering the guitars. 'I Am the Black Wizards' towers."],
    ["mayhem-de-mysteriis-dom-sathanas", "Dense, ringing riffs, relentless drums and Attila's ghoul liturgy. Start with 'Freezing Moon'."],
    ["burzum-hvis-lyset-tar-oss", "Four long pieces where riffs circle until you lose track of the clock."]
  ]
}
];
