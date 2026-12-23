// Every game in the cabinet: how it is introduced and which databases it opens.
export const GAMES = [
  {
    slug: 'small-talk', title: 'Small Talk', kind: 'Social stealth', count: '11 to 15 databases', time: '5 min',
    line: 'Start a rumour. Every villager remembers it in a private database.',
    goal: 'Make the magistrate believe the steward stole the grain, before market day and without being named.',
    how: ['Spend two favours a day. Whisper the tale to a villager, or muddle someone’s memory of who told them.',
      'At night the tale travels along the dotted lines.',
      'The magistrate needs to hear it from different people, and it must trace back to different first tellers.',
      'The constable follows the tale backwards, one head a night. If the trail reaches someone you whispered to, you are caught.'],
    dbs: [['Village', '#ffcf4a', 'who is friends with whom'], ['One mind per villager', '#9fd0c8', 'what that person heard, and from whom'], ['Constable', '#8fb8ff', 'who has been questioned']],
  },
  {
    slug: 'hollow', title: 'The Hollow', kind: 'Real-time chase', count: '3 to 5 databases', time: '2 min',
    line: 'Four wraiths hunt you, and each believes something different.',
    goal: 'Put out every candle, then reach the gate at the top. The wraiths only know what they have seen or been told.',
    how: ['Swipe, or use the arrow keys, to run.',
      'The pale outlines show where each wraith thinks you are.',
      'Drop a bar to close the passage behind you. A wraith keeps using its old map until it walks into the bar.',
      'When two wraiths meet they trade what they know.'],
    dbs: [['Crypt', '#e9e2cf', 'the true corridors'], ['Hound', '#ff7a59', 'its own map and last sighting'], ['Warden', '#7db4ff', 'the same, and when it last walked each cell'], ['Herald and Lurker', '#ffd34d', 'join on deeper levels']],
  },
  {
    slug: 'fogline', title: 'Fogline', kind: 'Territory war', count: '3 to 5 databases', time: '8 min',
    line: 'Rivals plan from their own maps. Yours is wrong too, and you can make theirs worse.',
    goal: 'Hold enough regions, or take every rival capital. Lose your own and it is over.',
    how: ['Tap one of your regions, then a neighbour, to march. You have three orders a turn.',
      'More attackers than defenders takes the ground. Capitals defend with two extra.',
      'You only see land next to yours. Greyed numbers are what you last saw.',
      'Land connected to your capital gains troops each turn. Land cut off from it starves.',
      'A bluff makes rivals believe a region is stronger or weaker than it is, for one turn.'],
    dbs: [['The field', '#f3ead2', 'the true map, sealed while you play'], ['Your intel', '#e9b22f', 'the map you see'], ['One per rival', '#d2503f', 'what that rival has seen, and all it plans from']],
  },
];
