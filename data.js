/* ONLY EDITS — mock catalog (deterministic, no backend) */
(function () {
  let seed = 20261102;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const pick = a => a[Math.floor(rnd() * a.length)];

  const ARTISTS = ['Juanes', 'Shakira', 'Karol G', 'J Balvin', 'Maluma', 'Rosalía', 'Camila Cabello', 'Daddy Yankee', 'Carlos Vives', 'Bad Gyal', 'Rauw Alejandro', 'Myke Towers', 'Feid', 'Nathy Peluso', 'Sebastián Yatra', 'Ozuna', 'Becky G', 'Manuel Turizo', 'Anitta', 'Nicky Jam'];
  const TITLES = ['Sol de Medianoche', 'Luna llena', 'Luz de la Noche', 'Luz de la Tarde', 'Luz de la Mañana', 'Luz de la Aurora', 'Luz de la Estrella', 'Cielo Estrellado', 'Noche Caliente', 'Amor Eterno', 'Noche de fiesta', 'Ritmo Salvaje', 'Corazones Rotos', 'Fiesta en la Playa', 'Brisa del Mar', 'Fuego Lento', 'Calle Ocho', 'Baila Conmigo', 'Sin Frenos', 'Mar Abierto', 'Dulce Veneno', 'Ojos de Cristal', 'Madrugada', 'Tu Recuerdo', 'Verano Eterno', 'Bajo la Lluvia', 'Ciudad Dormida', 'La Última Copa', 'Neón', 'Tormenta', 'Volver a Empezar', 'Piel Canela', 'Marea Alta', 'Oro y Plata', 'Pa\' la Pista', 'Tequila Sunrise', 'Malibú', 'Desierto', 'Hielo Seco', 'Medusa'];
  const EDITORS = ['Kobe', 'Mazza', 'Dj Lunar', 'Sanzo', 'Rizzo', 'Nomad', 'Kaleo', 'Vela', 'Oro', 'Delta'];
  const TYPES = ['Edit', 'Rework', 'Intro Edit', 'Club Edit', 'Remix', 'Bootleg'];
  const STYLES = ['Pop Latino', 'Reggaeton', 'Afro House', 'Tech House', 'Deep House', 'Amapiano', 'Dancehall', 'Moombahton', 'Flamenco Pop', 'Vallenato', 'Nu-Disco', 'Chillwave'];
  const ENERGY = ['Low', 'Medium', 'High'];
  const UNIVERSE = ['Romantic', 'Party', 'Nightlife', 'Urbain', 'Peak time', 'Sunset'];
  const MOOD = ['Chill', 'Vibrant', 'Energetic', 'Exciting', 'Melancholic', 'Joyful', 'Dreamy', 'Intense', 'Nostalgic'];
  const KEYS = ['1A', '2A', '3A', '4A', '5A', '6A', '7A', '8A', '9A', '10A', '11A', '12A', '1B', '4B', '8B', '9B', '11B', '12B'];
  const COVERS = 45;

  const tracks = [];
  for (let i = 0; i < 260; i++) {
    const style = i < 6 ? 'Pop Latino' : pick(STYLES);
    const bpmBase = { 'Afro House': 122, 'Tech House': 126, 'Deep House': 120, 'Amapiano': 112, 'Reggaeton': 94, 'Dancehall': 100, 'Moombahton': 108, 'Chillwave': 100, 'Nu-Disco': 118 }[style] || 105;
    const title = i === 0 ? 'Luna llena' : (i < 4 ? 'Sol de Medianoche' : pick(TITLES));
    const artist = i < 4 ? 'Juanes' : pick(ARTISTS);
    tracks.push({
      id: 't' + i,
      title,
      version: i < 4 ? '' : pick(EDITORS) + ' ' + pick(TYPES),
      artist,
      bpm: bpmBase + Math.floor(rnd() * 12) - 4,
      key: i < 6 ? '9A' : pick(KEYS),
      style,
      energy: i < 6 ? 'Medium' : pick(ENERGY),
      universe: i < 6 ? 'Romantic' : pick(UNIVERSE),
      mood: i < 6 ? 'Chill' : pick(MOOD),
      year: i < 6 ? 2024 : 2018 + Math.floor(rnd() * 9),
      cover: i < 6 ? 0 : Math.floor(rnd() * COVERS),
      isNew: rnd() < 0.35 || i < 3,
      dur: 150 + Math.floor(rnd() * 120),
      seed: Math.floor(rnd() * 1e9),
      plays: Math.floor(rnd() * 9000) + 200
    });
  }
  // a few showcased titles from the Figma file
  const showcase = ['Luz de la Noche', 'Luz de la Tarde', 'Luz de la Mañana', 'Luz de la Aurora', 'Luz de la Estrella'];
  const showArtists = ['Juanes', 'Shakira', 'Maluma', 'J Balvin', 'Rosalía'];
  for (let i = 0; i < 5; i++) Object.assign(tracks[10 + i], { title: showcase[i], artist: showArtists[i], bpm: 115, key: '9A', style: 'Pop Latino', energy: 'Medium', universe: 'Romantic', mood: 'Chill', year: 2024, isNew: true, version: '' });

  const early = tracks.slice(200, 224).map(t => Object.assign(t, { early: true, isNew: true }));
  const weekly = tracks.filter(t => !t.early).slice(30, 30 + 64);
  const top = tracks.filter(t => !t.early).slice().sort((a, b) => b.plays - a.plays).slice(0, 200);

  const STYLE_CARDS = ['Chillwave', 'Synthpop', 'Indie Rock', 'Lo-fi Hip Hop', 'Funk', 'Ambient', 'Electro Swing', 'Post-Rock', 'Deep House', 'Progressive Trance'];
  const GENRES = [
    { name: 'Afro House', img: 'ba1', tint: '#d04a24', h: 150 }, { name: 'House', img: 'ba3', tint: '#ffa72b', h: 216 },
    { name: 'Tech House', img: 'ba6', tint: '#ff6c22', h: 216 }, { name: 'Disco House', img: 'ba2', tint: '#ffd000', h: 216 },
    { name: 'Latin House', img: 'ba5', tint: '#ff6c22', h: 216 }, { name: 'Deep House', img: 'ba7', tint: '#d04a24', h: 216 },
    { name: 'Melodic House', img: 'ba8', tint: '#d04a24', h: 216 }, { name: 'Electro House', img: 'ba9', tint: '#ffb82b', h: 216 },
    { name: 'Melodic Techno', img: 'ba6', tint: '#ff205f', h: 216 }, { name: 'Arabic House', img: 'ba9', tint: '#ffb82b', h: 216 }];
  const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '');

  window.DB = { tracks, early, weekly, top, STYLES, KEYS, STYLE_CARDS, GENRES, slug, COVERS,
    byId: id => tracks.find(t => t.id === id),
    cover: t => 'assets/c/' + String(t.cover).padStart(2, '0') + '.webp' };
})();
