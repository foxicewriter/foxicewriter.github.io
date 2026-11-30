window.Fox = window.Fox || {};
(() => {
'use strict';
/* ============================================================
   Games: personal video-game projects.
   Each game is a boxed disc: open the case, take the disc.

   What a visitor sees, in the order they will ask for it:
     summary       one or two plain sentences: what is this (case panel, printed manual)
     paperLine     an optional extra line on the printed manual
     availability  can I play it now (case panel)
     about         the full description, in the "About this game" sheet:
                     lead    the premise, one paragraph each
                     how     what you do          [bold lead-in, sentence]
                     start   ways to begin        [name, sentence]   (optional)
                     expect  what it feels like   [sentence or [lead-in, sentence]]
                     before  what you need first  [lead-in, sentence]
     ratingReasons / contentDetail / warning / warningNote   the content section
     madeWith / aiInGame / credits                           who and what made it

   actions:
     download  { url, available, note }   available false = not on itch.io yet
     youtube   { url | null, note }       url null = coming soon
     play      { url }                    runs in the browser
   ============================================================ */

const ITCH = 'https://foxicewriter.itch.io/';

const GAMES = [
  {
    id: 'storyrune',
    rating: 14,
    title: 'StoryRune',
    status: 'Almost complete',
    cats: ['rpg'],
    platform: 'Windows PC',
    summary: 'A Deltarune fan game where an AI is the Dungeon Master. Type what you want to do and the story follows.',
    paperLine: 'Play it straight, or punch Berdly and see what happens.',
    availability: 'Almost complete. A beta is coming, so there is nothing to download yet.',
    about: {
      lead: [
        'StoryRune is a 2D RPG inspired by Deltarune. An AI plays the Dungeon Master, the narrator who decides what happens next, and the game turns its decisions into maps to explore, conversations, turn-based battles and music.'
      ],
      how: [
        ['Explore.', 'Walk through rooms and towns in the style of Deltarune, talk to people and look closer at objects.'],
        ['Say what you want.', 'When someone talks to you there is no menu of replies. You type your own answer.'],
        ['Do something nobody planned.', 'While you explore, press T and describe an action, like punching Berdly for being annoying. The AI decides what happens next.'],
        ['Fight or show mercy.', 'Battles are turn-based, with FIGHT, ACT, MAGIC, ITEM, SPARE and DEFEND, and bullet patterns to dodge. Choose ACT, then Improvise, to try your own idea.'],
        ['Come back later.', 'Places stay the same once they exist, and your campaign is saved, so the story continues where you left it.']
      ],
      startTitle: 'Three ways to start',
      start: [
        ['Deltarune', 'The classic world with a new story. Characters can join your team, leave it or change sides, and you can ask the Dungeon Master for things like “more Noelle” or “a darker tone”.'],
        ['Custom', 'Write your own story, then choose the tone, where it starts, your hero’s name and look, your companions, and whether Deltarune characters can appear.'],
        ['Random', 'The game picks a setting, a conflict, a tone, a team and a secret twist. You can roll again before you begin.']
      ],
      expect: [
        'The story is written as you play, so nothing is scripted in advance and endings are never fixed.',
        'Replies appear while the AI is still writing. If you catch up with it, the game waits for the next line.',
        'The AI you choose shapes the writing, and like any AI it can make mistakes.'
      ],
      before: [
        ['A Windows PC.', 'Windows 10 or 11, 64-bit.'],
        ['Deltarune.', 'Have DELTARUNE or the DELTARUNE demo installed. StoryRune reads the art and music from your own copy the first time it starts, and does not include them.'],
        ['An AI to run the story.', 'Choose it in the menu: a chat service, an app or command-line tool, or a model on your own computer. There is also an offline demo.'],
        ['Internet.', 'Needed for the first setup, and for any online AI, which also needs your own account.'],
        ['AI Slop filter.', 'On by default. It limits the Dungeon Master to AI that runs on your own computer or network, or to open-source command-line tools, so you can avoid companies you would rather not use. You can turn it off in Settings.']
      ]
    },
    ratingReasons: ['Fantasy violence', 'AI-written dialogue can get crude', 'Open-ended story'],
    contentDetail: [
      'You can attack and punch characters.',
      'AI-written dialogue can include crude humour or mild language.',
      'The story is open-ended, so situations are not scripted in advance.',
      'The game tells the AI to avoid explicit content. Non-explicit romance is allowed, and the policies of your AI provider also apply.'
    ],
    aiInGame: ['The Dungeon Master is an AI that you choose.'],
    madeWith: ['Claude Opus 5.5 in Claude Code: the whole game was vibe coded'],
    credits: ['DELTARUNE and all of its music © Toby Fox', 'An unofficial fan game based on DELTARUNE'],
    trailer: null,
    actions: { download: { url: ITCH, available: false, note: 'Not available to download yet. Coming in the beta.' } },
    look: { base: '#17112b', ink: '#f6e9ff', accent: '#e8324f', fit: 'width', caseColor: 0x1f4fc4 }
  },
  {
    id: 'sonic-exe',
    rating: 16,
    title: 'Sonic.exe: The Apocalypse',
    short: 'Sonic.exe: The Apocalypse',
    status: 'In development',
    cats: ['horror'],
    platform: 'Windows PC',
    summary: 'A psychological horror fan game inside a simulation. You are the researcher at the terminal, watching an experiment go wrong.',
    availability: 'In development. The download is not available yet.',
    about: {
      lead: [
        'Somewhere in a corporate lab, researchers built a simulation and filled it with minds: Sonic, Tails, Knuckles, Robotnik and everyone on their islands. They think, they feel and they remember, and they do not know they are being watched.',
        'Then Robotnik’s virus got into the code. One of them learned the truth, that the world is a simulation, and that knowledge broke something. A copy of Sonic became something else, and it has started hurting the others, one by one, while the experiment keeps recording.'
      ],
      how: [
        ['Watch.', 'You are the researcher at the terminal. You see what happens to Sonic, Tails, Knuckles, Robotnik and the others while the experiment keeps recording.'],
        ['Talk to it.', 'You can speak with what Sonic became. It answers, and it remembers what you said.']
      ],
      expect: [
        'This is not a story about a demon. It is about what happens when the most powerful technology ever made belongs to people who only care about profit.',
        'The minds in the simulation were made to be used, and nobody asked them. The game keeps asking one question: who should control what we create?',
        'The look borrows from VHS tape and a 2007 internet upload.'
      ],
      before: [
        ['A Windows PC.', '64-bit Windows. Nothing else to install.'],
        ['Not out yet.', 'There is no download for now. Follow the experiment on YouTube for news.']
      ]
    },
    ratingReasons: ['Psychological horror and gore', 'Torture, death and grief', 'Jumpscares and flashing lights'],
    contentDetail: [
      'Psychological horror and disturbing imagery.',
      'Gore, and themes of torture, death and grief.',
      'Jumpscares, loud sudden sounds and flashing lights.'
    ],
    warning: 'Content warning: horror, gore, flashing lights and loud sudden sounds.',
    warningNote: 'Not suitable for younger players or anyone sensitive to flashing images.',
    madeWith: ['Claude Opus 5.5 in Claude Code: code'],
    credits: [
      'Music: Interrogation and Robotnik Torture, original music by the Sonic.exe official remaster team',
      'Sonic the Hedgehog characters © SEGA',
      'An unofficial fan game'
    ],
    trailer: null,
    actions: {
      download: { url: ITCH, available: false, note: 'Download unavailable for now.' },
      youtube: { url: 'https://www.youtube.com/@PolarTechResearchArchives', note: 'Opening the archive on YouTube.' }
    },
    look: { base: '#070908', ink: '#d8ffe0', accent: '#d1121f', caseColor: 0x08080a, focusY: 0.3 }
  }
];

/* trailers: set  trailer: 'https://youtu.be/VIDEO_ID'  (or a bare id, or a path to an .mp4 / .webm) and the case shows it.
   It only loads when someone presses play. Leave it null and the manual shows a still of the art instead. */
function parseTrailer(t) {
  if (!t) return null;
  if (typeof t === 'string') {
    const m = t.match(/(?:youtu\.be\/|[?&]v=|embed\/|shorts\/)([\w-]{11})/);
    if (m) return { youtube: m[1] };
    if (/^[\w-]{11}$/.test(t)) return { youtube: t };
    if (/\.(mp4|webm)(\?.*)?$/i.test(t)) return { file: t };
    return null;
  }
  return t.youtube || t.file ? t : null;
}
GAMES.forEach((game) => { game.trailer = parseTrailer(game.trailer); });

const GAME_CATS = [
  { id: 'all', label: 'All' },
  { id: 'rpg', label: 'RPG' },
  { id: 'horror', label: 'Horror' }
];

window.Fox.GAMES = GAMES;
window.Fox.GAME_CATS = GAME_CATS;
window.Fox.ITCH_URL = ITCH;
})();
