export type CampusRestaurantDish = {
  id: string;
  name: string;
  price: string;
  note: string;
  photo: string;
};

export type CampusRestaurant = {
  id: string;
  name: string;
  campus: "Tijuana" | "Mexicali" | "Ensenada";
  area: string;
  hours: string;
  rating: number;
  reviews: number;
  walkMinutes: number;
  lat: number;
  lng: number;
  photo: string;
  dishes: CampusRestaurantDish[];
};

export const campusRestaurants: CampusRestaurant[] = [
  {
    id: "otay-pastor",
    name: "Tacos del Otay",
    campus: "Tijuana",
    area: "Mesa de Otay, frente a FCQI",
    hours: "8:00 – 18:00",
    rating: 4.7,
    reviews: 128,
    walkMinutes: 6,
    lat: 32.5312,
    lng: -116.9661,
    photo: "https://images.unsplash.com/photo-1551504734-5ee1c4a1479b?auto=format&fit=crop&w=900&q=70",
    dishes: [
      { id: "adobada", name: "Taco de adobada", price: "$28", note: "Tortilla hecha al momento, piña y salsa de chile de árbol.", photo: "https://images.unsplash.com/photo-1551504734-5ee1c4a1479b?auto=format&fit=crop&w=900&q=70" },
      { id: "suadero", name: "Taco de suadero", price: "$26", note: "Carne suave, cebolla, cilantro y salsa verde.", photo: "https://images.unsplash.com/photo-1565299585323-38d6b0865b47?auto=format&fit=crop&w=900&q=70" },
      { id: "quesadilla", name: "Quesadilla de asada", price: "$42", note: "Queso Oaxaca y carne asada en tortilla de harina.", photo: "https://images.unsplash.com/photo-1618040996337-56970f201b95?auto=format&fit=crop&w=900&q=70" },
    ],
  },
  {
    id: "loncheria-u",
    name: "Lonchería La U",
    campus: "Tijuana",
    area: "Calzada Universidad",
    hours: "7:30 – 16:30",
    rating: 4.5,
    reviews: 86,
    walkMinutes: 9,
    lat: 32.5284,
    lng: -116.9694,
    photo: "https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=900&q=70",
    dishes: [
      { id: "torta-milanesa", name: "Torta de milanesa", price: "$78", note: "Bolillo crujiente, aguacate y pico de gallo.", photo: "https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=900&q=70" },
      { id: "caldo", name: "Caldo de res", price: "$85", note: "Con arroz, verdura y salsa de la casa.", photo: "https://images.unsplash.com/photo-1547592166-23acba624cb7?auto=format&fit=crop&w=900&q=70" },
      { id: "jamaica", name: "Jamaica natural", price: "$22", note: "Agua del día, sin tanto azúcar.", photo: "https://images.unsplash.com/photo-1544145945-f9048c6c2006?auto=format&fit=crop&w=900&q=70" },
    ],
  },
  {
    id: "roll-otay",
    name: "Roll Otay",
    campus: "Tijuana",
    area: "Parque industrial, a una cuadra",
    hours: "11:00 – 21:00",
    rating: 4.4,
    reviews: 61,
    walkMinutes: 12,
    lat: 32.5336,
    lng: -116.9718,
    photo: "https://images.unsplash.com/photo-1579871494447-9811cf80d66d?auto=format&fit=crop&w=900&q=70",
    dishes: [
      { id: "california", name: "California roll", price: "$92", note: "Aguacate, cangrejo y ajonjolí.", photo: "https://images.unsplash.com/photo-1579871494447-9811cf80d66d?auto=format&fit=crop&w=900&q=70" },
      { id: "spicy-tuna", name: "Spicy tuna", price: "$98", note: "Atún, sriracha y cebollín.", photo: "https://images.unsplash.com/photo-1617196034796-73dfa7b1fd56?auto=format&fit=crop&w=900&q=70" },
    ],
  },
  {
    id: "cenaduria-mxl",
    name: "Cenaduría del Río",
    campus: "Mexicali",
    area: "Unidad universitaria, rumbo a FIM",
    hours: "17:00 – 23:00",
    rating: 4.8,
    reviews: 203,
    walkMinutes: 8,
    lat: 32.6319,
    lng: -115.4472,
    photo: "https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?auto=format&fit=crop&w=900&q=70",
    dishes: [
      { id: "burritas", name: "Burritas de lomo", price: "$38", note: "Clásicas de Mexicali, con guacamole.", photo: "https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=900&q=70" },
      { id: "machaca", name: "Machaca con huevo", price: "$72", note: "Desayuno que también sale de noche.", photo: "https://images.unsplash.com/photo-1482049016687-2d3ff1e3a5fc?auto=format&fit=crop&w=900&q=70" },
      { id: "agua-horchata", name: "Horchata", price: "$25", note: "De arroz, canela y un toque de vainilla.", photo: "https://images.unsplash.com/photo-1525385133512-2f3bdd039054?auto=format&fit=crop&w=900&q=70" },
    ],
  },
  {
    id: "coffee-fim",
    name: "Café 105",
    campus: "Mexicali",
    area: "Pasillo de Ingeniería",
    hours: "7:00 – 17:00",
    rating: 4.3,
    reviews: 54,
    walkMinutes: 3,
    lat: 32.6304,
    lng: -115.4429,
    photo: "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=900&q=70",
    dishes: [
      { id: "americano", name: "Americano", price: "$32", note: "Doble shot, para el laboratorio de las 8.", photo: "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=900&q=70" },
      { id: "pan", name: "Concha", price: "$22", note: "Del día, azúcar y vainilla.", photo: "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=900&q=70" },
    ],
  },
  {
    id: "mariscos-ens",
    name: "Mariscos Ensenada Norte",
    campus: "Ensenada",
    area: "Cerca de FIAD",
    hours: "10:00 – 18:00",
    rating: 4.6,
    reviews: 97,
    walkMinutes: 11,
    lat: 31.8668,
    lng: -116.6079,
    photo: "https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=900&q=70",
    dishes: [
      { id: "tostada-ceviche", name: "Tostada de ceviche", price: "$48", note: "Pescado del día, pepino y salsa negra.", photo: "https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=900&q=70" },
      { id: "pescado", name: "Pescado empanizado", price: "$110", note: "Con arroz, ensalada y tortillas.", photo: "https://images.unsplash.com/photo-1535399831215-1c0c4c5dfad0?auto=format&fit=crop&w=900&q=70" },
    ],
  },
  {
    id: "artes-cafe",
    name: "Taller Café",
    campus: "Ensenada",
    area: "Facultad de Artes",
    hours: "8:30 – 16:00",
    rating: 4.2,
    reviews: 33,
    walkMinutes: 5,
    lat: 31.8631,
    lng: -116.6024,
    photo: "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=900&q=70",
    dishes: [
      { id: "latte", name: "Latte de vainilla", price: "$45", note: "Leche entera o de avena.", photo: "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=900&q=70" },
      { id: "brownie", name: "Brownie de cacao", price: "$38", note: "Hecho en el taller, sale tibio.", photo: "https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=900&q=70" },
    ],
  },
];

export function restaurantMapSrc(restaurant: CampusRestaurant) {
  const span = 0.012;
  const { lat, lng } = restaurant;
  const bbox = [lng - span, lat - span, lng + span, lat + span].join(",");
  return `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bbox)}&layer=mapnik&marker=${encodeURIComponent(`${lat},${lng}`)}`;
}
