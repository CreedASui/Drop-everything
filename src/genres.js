// What kind of music each song is, for finding one without going through the whole list. A song can be in two groups.
export const GENRES = {
  'Rock & Metal': ['Ash Circuit', 'The Wolves of May', 'Furnace Saints', 'Crown of Cinders'],
  'Folk & Medieval': ['The Last Portcullis', 'The Wolves of May'],
  'Orchestral': ['Glass Cathedral', 'The Ninth Toll', 'Black Sail Sunrise'],
  'Electronic': ['Neon Perihelion'],
  'Latin': ['Sol de Janeiro'],
};
// The songs of a group, in the order of the setlist. Without a name, or with one that doesn't exist, it's all of them.
export const inGenre = (songs, name) => GENRES[name] ? songs.filter(s => GENRES[name].includes(s.title)) : songs;
// What comes after a song in its group. A song that isn't in the group goes on with the whole setlist.
export const following = (songs, name, song) => { const group = inGenre(songs, name), list = group.includes(song) ? group : songs; return list[list.indexOf(song) + 1]; };
