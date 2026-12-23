// Curated song playlists. Items are [song, source, note]; source is a release id from the timeline, or
// { artist, album, date, wiki } for a song whose band is not on the site (wiki = Wikipedia article, for the cover). generate-data.mjs sorts by release date.
// `after` places the list below that album playlist. `appleUrl` is an Apple Music playlist share link (or null).
export const songPlaylists = [
{
  id: "roots-of-thrash-songs",
  after: "roots-of-thrash",
  title: "Roots of Thrash: The Songs",
  description: "The single tracks that pointed the way, including plenty from albums that otherwise headed somewhere else. In release order.",
  appleUrl: "https://music.apple.com/us/playlist/roots-of-thrash/pl.u-qxEYDTDvKk7",
  items: [
    ["Fireball", "deep-purple-fireball", "Ian Paice plays it with a second kick drum, reportedly borrowed from Keith Moon's kit, and the band hangs on for dear life."],
    ["Children of the Grave", "black-sabbath-master-of-reality", "Iommi tunes down and gallops anyway. Half of heavy metal's right-hand technique is in here."],
    ["Breadfan", "budgie-never-turn-your-back-on-a-friend", "A frantic, circling riff from a Welsh trio in 1973. Metallica covered it and hardly had to change a thing."],
    ["Shylock", { artist: "Buffalo", album: "Volcanic Rock", date: "1973-08", wiki: "Volcanic Rock (album)" }, "Sydney's answer to Sabbath, with a fast, crunchy riff that gets to 'Symptom of the Universe' territory two years early."],
    ["Stone Cold Crazy", { artist: "Queen", album: "Sheer Heart Attack", date: "1974-11-08", wiki: "Sheer Heart Attack" }, "Yes, Queen. Two minutes of clipped, breathless riffing in 1974, and Metallica later won a Grammy with it."],
    ["Symptom of the Universe", "black-sabbath-sabotage", "Chug, chug, stab. If you had to name one riff as thrash's grandfather, start the argument here."],
    ["Achilles Last Stand", "led-zeppelin-presence", "Ten minutes at a flat gallop, with Bonham kicking holes in the floor. Zeppelin's most metal moment by a distance."],
    ["Blitzkrieg Bop", "ramones-ramones", "All downstrokes, no solo, gone in just over two minutes. Rhythm guitarists were paying attention."],
    ["Dissident Aggressor", "judas-priest-sin-after-sin", "The meanest thing on an album that also has a Joan Baez cover. Slayer took it for South of Heaven."],
    ["Barracuda", { artist: "Heart", album: "Little Queen", date: "1977-05-14", wiki: "Little Queen" }, "That galloping riff belongs in this company, and Ann Wilson sounds ready to bite someone."],
    ["Exciter", "judas-priest-stained-class", "Les Binks opens with a double-kick charge and Halford goes through the ceiling. Speed metal, in 1978."],
    ["Kill the King", "rainbow-long-live-rock-n-roll", "Blackmore, Dio and Cozy Powell at full tilt on an album that slows down elsewhere. Heathen covered it."],
    ["Overkill", "motorhead-overkill", "Two false endings, because once was not enough. The double kick here changed what drummers thought was allowed."],
    ["Phantom of the Opera", "iron-maiden-iron-maiden", "Seven minutes of gear changes and twin leads. Every long thrash song with too many riffs has this in its blood."],
    ["Motorcycle Man", "saxon-wheels-of-steel", "Biff Byford and a riff with the throttle stuck open. Saxon rarely went this fast again."],
    ["Am I Evil?", "diamond-head-lightning-to-the-nations", "A slow, menacing march, then the trap door opens. Metallica put it on the B-side of 'Creeping Death'."],
    ["Witching Hour", "venom-welcome-to-hell", "Out of tune, out of time and out of control. Ugly enough to start a whole other genre as well."],
    ["Pay to Cum", "bad-brains-bad-brains", "A minute and a half of hardcore played with frightening precision. Speed as a discipline, not an accident."],
    ["666", "anvil-metal-on-metal", "Robb Reiner's drumming alone earns the place. The title track gets the fame; this one gets the neck."],
    ["Protest and Survive", "discharge-hear-nothing-see-nothing-say-nothing", "Shouted slogans over a guitar like a cement mixer. Anthrax later covered it, and you can hear why."],
    ["Faster Than the Speed of Light", "raven-wiped-out", "The Gallagher brothers call their shot in the title and then try to make good on it."],
    ["Fast as a Shark", "accept-restless-and-wild", "A corny German folk record, a needle scratch, a scream, and then relentless double kick. Still the best entrance here."],
    ["Evil", "mercyful-fate-melissa", "Hank Shermann and Michael Denner's riffs keep turning corners. Metallica folded it into their Mercyful Fate medley."],
    ["Green Hell", "misfits-earth-a-d-wolfs-blood", "Horror punk so fast it is nearly thrash already. Metallica bolted it to 'Last Caress' in 1987."],
  ],
},
];
