import type { Cenario, Porta, Tamanho, Terreno } from "masmorra/v2";

export type Lang = "pt" | "en";

export type ObjectCategory = "all" | "furniture" | "nature" | "crypt" | "nautical";

export const OBJECT_CATALOG: { id: string; cat: Exclude<ObjectCategory, "all"> }[] = [
  { id: "mesa", cat: "furniture" },
  { id: "cadeira", cat: "furniture" },
  { id: "cama", cat: "furniture" },
  { id: "estante", cat: "furniture" },
  { id: "lareira", cat: "furniture" },
  { id: "tapete", cat: "furniture" },
  { id: "vela", cat: "furniture" },
  { id: "bau", cat: "furniture" },
  { id: "balcao", cat: "furniture" },
  { id: "fogao", cat: "furniture" },
  { id: "banco", cat: "furniture" },
  { id: "tonel", cat: "furniture" },
  { id: "forja", cat: "furniture" },
  { id: "bigorna", cat: "furniture" },
  { id: "arvore", cat: "nature" },
  { id: "arbusto", cat: "nature" },
  { id: "pedra", cat: "nature" },
  { id: "rocha", cat: "nature" },
  { id: "fogueira", cat: "nature" },
  { id: "barraca", cat: "nature" },
  { id: "tronco", cat: "nature" },
  { id: "poco", cat: "nature" },
  { id: "fonte", cat: "nature" },
  { id: "altar", cat: "crypt" },
  { id: "sarcofago", cat: "crypt" },
  { id: "estatua", cat: "crypt" },
  { id: "pilar", cat: "crypt" },
  { id: "lapide", cat: "crypt" },
  { id: "tumulo", cat: "crypt" },
  { id: "ossos", cat: "crypt" },
  { id: "entulho", cat: "crypt" },
  { id: "caldeirao", cat: "crypt" },
  { id: "circulo_magico", cat: "crypt" },
  { id: "cristal", cat: "crypt" },
  { id: "armadura", cat: "crypt" },
  { id: "barril", cat: "nautical" },
  { id: "caixote", cat: "nautical" },
  { id: "carroca", cat: "nautical" },
  { id: "mastro", cat: "nautical" },
  { id: "leme", cat: "nautical" },
  { id: "canhao", cat: "nautical" },
  { id: "escada", cat: "nautical" },
  { id: "alcapao", cat: "nautical" },
  { id: "corda", cat: "nautical" },
  { id: "picareta", cat: "nautical" },
  { id: "vagoneta", cat: "nautical" },
  { id: "saco", cat: "nautical" },
  { id: "balsa", cat: "nautical" },
];

export const OBJECT_TYPES = OBJECT_CATALOG.map((o) => o.id);

export type ScenarioGroup = "all" | "structures" | "wild" | "underground";

export const SCENARIO_GROUPS: Record<Cenario, Exclude<ScenarioGroup, "all">> = {
  masmorra: "underground",
  caverna: "underground",
  mina: "underground",
  esgoto: "underground",
  arena: "underground",
  floresta: "wild",
  estrada: "wild",
  acampamento: "wild",
  pantano: "wild",
  costa: "wild",
  deserto: "wild",
  oasis: "structures",
  desfiladeiro: "wild",
  navio: "wild",
  casa: "structures",
  taverna: "structures",
  templo: "structures",
  torre: "structures",
  ruinas: "structures",
  forte: "structures",
  cemiterio: "structures",
  vila: "structures",
  cidade: "structures",
};

export const TERRAIN_TYPES: Terreno[] = [".", "=", "~", "W", "D", "C", "#"];
export const DOOR_TYPES: Porta["tipo"][] = ["porta", "arco", "portao", "secreta", "escada"];

type Dict = {
  subtitle: string;
  shareLink: string;
  linkCopied: string;
  exportPng: string;
  exportJson: string;
  scenario: string;
  size: string;
  quantity: string;
  floors: string;
  auto: string;
  secrets: string;
  theme: string;
  themePlaceholder: string;
  seed: string;
  reroll: string;
  style: string;
  styleNotebook: string;
  styleNocturnal: string;
  grid: string;
  showSecrets: string;
  drawerOpen: string;
  drawerClose: string;
  tabGenerate: string;
  tabEdit: string;
  tabExport: string;
  toolPan: string;
  toolRename: string;
  toolObject: string;
  toolTerrain: string;
  toolDoor: string;
  rotate: string;
  undo: string;
  resetEdits: string;
  fitView: string;
  zoomIn: string;
  zoomOut: string;
  renameTitle: string;
  renameHint: string;
  saveName: string;
  cancel: string;
  objectTypeLabel: string;
  objectHint: string;
  terrainLabel: string;
  terrainHint: string;
  doorLabel: string;
  doorHint: string;
  statsAreas: string;
  statsSize: string;
  scenarioGroups: Record<ScenarioGroup, string>;
  objectCategories: Record<ObjectCategory, string>;
  scenarios: Record<Cenario, string>;
  sizes: Record<Tamanho, string>;
  sizeShort: Record<Tamanho, string>;
  terrains: Record<Terreno, string>;
  doors: Record<Porta["tipo"], string>;
  objects: Record<string, string>;
  licenseNote: string;
};

export const I18N: Record<Lang, Dict> = {
  pt: {
    subtitle: "Gerador de mapas táticos",
    shareLink: "Copiar link",
    linkCopied: "Link copiado!",
    exportPng: "PNG",
    exportJson: "JSON",
    scenario: "Cenário",
    size: "Tamanho",
    quantity: "Quantidade",
    floors: "Andares",
    auto: "Auto",
    secrets: "Portas secretas",
    theme: "Tema",
    themePlaceholder: "cripta, taverna, pirata, dracar…",
    seed: "Semente",
    reroll: "Sortear",
    style: "Estilo",
    styleNotebook: "Caderno",
    styleNocturnal: "Noturno",
    grid: "Grade",
    showSecrets: "Ver secretas",
    drawerOpen: "Opções",
    drawerClose: "Recolher",
    tabGenerate: "Gerar",
    tabEdit: "Ajustar",
    tabExport: "Exportar",
    toolPan: "Navegar",
    toolRename: "Renomear",
    toolObject: "Objeto",
    toolTerrain: "Terreno",
    toolDoor: "Porta",
    rotate: "Girar (R)",
    undo: "Desfazer",
    resetEdits: "Restaurar",
    fitView: "Ajustar tela",
    zoomIn: "Aproximar",
    zoomOut: "Afastar",
    renameTitle: "Renomear área",
    renameHint: "Clique em uma área do mapa para renomear.",
    saveName: "Salvar",
    cancel: "Cancelar",
    objectHint: "Clique para colocar (R gira); clique em um objeto para remover.",
    objectTypeLabel: "Objeto",
    terrainLabel: "Terreno",
    terrainHint: "Clique em uma casa do mapa para pintar o terreno.",
    doorLabel: "Porta",
    doorHint: "Clique na borda entre casas para colocar ou remover porta.",
    statsAreas: "áreas",
    statsSize: "casas",
    scenarioGroups: {
      all: "Todos (23)",
      structures: "Estruturas",
      wild: "Natureza",
      underground: "Subterrâneo",
    },
    objectCategories: {
      all: "Todos",
      furniture: "Móveis",
      nature: "Natureza",
      crypt: "Cripta",
      nautical: "Náutico",
    },
    scenarios: {
      masmorra: "Masmorra",
      caverna: "Caverna",
      floresta: "Floresta",
      casa: "Casa",
      vila: "Vila",
      cidade: "Cidade",
      navio: "Navio",
      cemiterio: "Cemitério",
      estrada: "Estrada",
      acampamento: "Acampamento",
      ruinas: "Ruínas",
      templo: "Templo",
      taverna: "Taverna",
      torre: "Torre",
      pantano: "Pântano",
      costa: "Costa / Docas",
      deserto: "Deserto",
      oasis: "Oásis / Vila",
      desfiladeiro: "Desfiladeiro",
      mina: "Mina",
      esgoto: "Esgoto",
      forte: "Forte",
      arena: "Arena",
    },
    sizes: {
      pequeno: "Pequeno",
      medio: "Médio",
      grande: "Grande",
    },
    sizeShort: {
      pequeno: "P",
      medio: "M",
      grande: "G",
    },
    terrains: {
      ".": "Chão",
      "=": "Caminho",
      "~": "Água rasa",
      W: "Água funda",
      D: "Difícil",
      C: "Abismo",
      "#": "Parede / Fora",
    },
    doors: {
      porta: "Porta",
      arco: "Arco",
      portao: "Portão",
      secreta: "Secreta",
      escada: "Escada",
    },
    objects: {
      mesa: "Mesa",
      cadeira: "Cadeira",
      cama: "Cama",
      bau: "Baú",
      barril: "Barril",
      caixote: "Caixote",
      estante: "Estante",
      lareira: "Lareira",
      fogueira: "Fogueira",
      altar: "Altar",
      sarcofago: "Sarcófago",
      estatua: "Estátua",
      pilar: "Pilar",
      poco: "Poço",
      fonte: "Fonte",
      tapete: "Tapete",
      vela: "Vela",
      arvore: "Árvore",
      arbusto: "Arbusto",
      pedra: "Pedra",
      rocha: "Rocha",
      barraca: "Barraca",
      tronco: "Tronco",
      carroca: "Carroça",
      mastro: "Mastro",
      leme: "Leme",
      canhao: "Canhão",
      escada: "Escada",
      alcapao: "Alçapão",
      corda: "Corda",
      lapide: "Lápide",
      tumulo: "Túmulo",
      ossos: "Ossos",
      entulho: "Entulho",
      balcao: "Balcão",
      fogao: "Fogão",
      banco: "Banco",
      tonel: "Tonel",
      picareta: "Picareta",
      vagoneta: "Vagoneta",
      cristal: "Cristal",
      forja: "Forja",
      bigorna: "Bigorna",
      saco: "Saco",
      caldeirao: "Caldeirão",
      circulo_magico: "Círculo mágico",
      armadura: "Armadura",
      balsa: "Bote / Balsa",
    },
    licenseNote: "Código aberto · LGPL-3.0",
  },
  en: {
    subtitle: "Procedural battlemap studio",
    shareLink: "Copy link",
    linkCopied: "Link copied!",
    exportPng: "PNG",
    exportJson: "JSON",
    scenario: "Scenario",
    size: "Size",
    quantity: "Count",
    floors: "Floors",
    auto: "Auto",
    secrets: "Secret doors",
    theme: "Theme",
    themePlaceholder: "crypt, tavern, pirate, longship…",
    seed: "Seed",
    reroll: "Reroll",
    style: "Style",
    styleNotebook: "Notebook",
    styleNocturnal: "Nocturnal",
    grid: "Grid",
    showSecrets: "Show secrets",
    drawerOpen: "Options",
    drawerClose: "Collapse",
    tabGenerate: "Generate",
    tabEdit: "Adjust",
    tabExport: "Export",
    toolPan: "Pan",
    toolRename: "Rename",
    toolObject: "Object",
    toolTerrain: "Terrain",
    toolDoor: "Door",
    rotate: "Rotate (R)",
    undo: "Undo",
    resetEdits: "Reset",
    fitView: "Fit view",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    renameTitle: "Rename area",
    renameHint: "Click an area on the map to rename it.",
    saveName: "Save",
    cancel: "Cancel",
    objectHint: "Click to place (R rotates); click an object to remove.",
    objectTypeLabel: "Object",
    terrainLabel: "Terrain",
    terrainHint: "Click a map tile to paint its terrain.",
    doorLabel: "Door",
    doorHint: "Click a tile edge to place or remove a door.",
    statsAreas: "areas",
    statsSize: "tiles",
    scenarioGroups: {
      all: "All (23)",
      structures: "Structures",
      wild: "Wilderness",
      underground: "Underground",
    },
    objectCategories: {
      all: "All",
      furniture: "Furniture",
      nature: "Nature",
      crypt: "Crypt",
      nautical: "Nautical",
    },
    scenarios: {
      masmorra: "Dungeon",
      caverna: "Cave",
      floresta: "Forest",
      casa: "House",
      vila: "Village",
      cidade: "City",
      navio: "Ship",
      cemiterio: "Cemetery",
      estrada: "Road / Bridge",
      acampamento: "Camp",
      ruinas: "Ruins",
      templo: "Temple",
      taverna: "Tavern",
      torre: "Tower",
      pantano: "Swamp",
      costa: "Coast / Docks",
      deserto: "Desert",
      oasis: "Oasis Village",
      desfiladeiro: "Canyon",
      mina: "Mine",
      esgoto: "Sewer",
      forte: "Fortress",
      arena: "Arena",
    },
    sizes: {
      pequeno: "Small",
      medio: "Medium",
      grande: "Large",
    },
    sizeShort: {
      pequeno: "S",
      medio: "M",
      grande: "L",
    },
    terrains: {
      ".": "Floor",
      "=": "Path",
      "~": "Shallow water",
      W: "Deep water",
      D: "Rough",
      C: "Chasm",
      "#": "Wall / Void",
    },
    doors: {
      porta: "Door",
      arco: "Archway",
      portao: "Gate",
      secreta: "Secret",
      escada: "Stairs",
    },
    objects: {
      mesa: "Table",
      cadeira: "Chair",
      cama: "Bed",
      bau: "Chest",
      barril: "Barrel",
      caixote: "Crate",
      estante: "Bookshelf",
      lareira: "Hearth",
      fogueira: "Campfire",
      altar: "Altar",
      sarcofago: "Sarcophagus",
      estatua: "Statue",
      pilar: "Pillar",
      poco: "Well",
      fonte: "Fountain",
      tapete: "Rug",
      vela: "Candle",
      arvore: "Tree",
      arbusto: "Bush",
      pedra: "Stone",
      rocha: "Boulder",
      barraca: "Tent",
      tronco: "Log",
      carroca: "Cart",
      mastro: "Mast",
      leme: "Helm",
      canhao: "Cannon",
      escada: "Stairs",
      alcapao: "Trapdoor",
      corda: "Rope",
      lapide: "Headstone",
      tumulo: "Tomb",
      ossos: "Bones",
      entulho: "Rubble",
      balcao: "Bar counter",
      fogao: "Stove",
      banco: "Bench",
      tonel: "Keg",
      picareta: "Pickaxe",
      vagoneta: "Minecart",
      cristal: "Crystal",
      forja: "Forge",
      bigorna: "Anvil",
      saco: "Sack",
      caldeirao: "Cauldron",
      circulo_magico: "Magic circle",
      armadura: "Armor stand",
      balsa: "Rowboat",
    },
    licenseNote: "Open source · LGPL-3.0",
  },
};
