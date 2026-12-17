import type { EquipmentDoc } from "../types.js";

export type OwnerSeed = { key: string; name: string; area: string; district: string; verified: boolean; phone: string };

export const OWNERS: OwnerSeed[] = [
  { key: "demo", name: "Farhan Kabir", area: "Mirpur 10", district: "Dhaka", verified: true, phone: "01811000002" },
  { key: "bismillah", name: "Bismillah Shamiana House", area: "Azimpur", district: "Dhaka", verified: true, phone: "01711000101" },
  { key: "soundwave", name: "SoundWave Events", area: "Moghbazar", district: "Dhaka", verified: true, phone: "01711000102" },
  { key: "powerup", name: "PowerUp Generators BD", area: "Tejgaon", district: "Dhaka", verified: true, phone: "01711000103" },
  { key: "lensrent", name: "LensRent Dhaka", area: "Dhanmondi", district: "Dhaka", verified: true, phone: "01711000104" },
  { key: "buildeasy", name: "BuildEasy Tools", area: "Badda", district: "Dhaka", verified: false, phone: "01711000105" },
  { key: "ctg", name: "Chattogram Event Supply", area: "Agrabad", district: "Chattogram", verified: true, phone: "01711000106" },
  { key: "agrohire", name: "Green Field Agro Hire", area: "Sadar", district: "Gazipur", verified: false, phone: "01711000107" },
  { key: "phoolkoli", name: "Phoolkoli Decor", area: "Uttara Sector 4", district: "Dhaka", verified: true, phone: "01711000108" },
  { key: "careathome", name: "CareAtHome Medical Rentals", area: "Panthapath", district: "Dhaka", verified: true, phone: "01711000109" },
  { key: "trailtent", name: "Trail and Tent BD", area: "Zindabazar", district: "Sylhet", verified: true, phone: "01711000110" },
  { key: "earthworks", name: "Rahman Earthworks", area: "Fatullah", district: "Narayanganj", verified: true, phone: "01711000111" },
  { key: "khelaghor", name: "Khelaghor Sports Rental", area: "Mirpur 2", district: "Dhaka", verified: true, phone: "01711000112" },
  { key: "shapla", name: "Shapla Halls and Rooftops", area: "Mohammadpur", district: "Dhaka", verified: true, phone: "01711000113" },
];

type ItemSeed = Pick<
  EquipmentDoc,
  "name" | "category" | "brand" | "model" | "condition" | "rentalPrice" | "rentalType" | "totalQuantity" | "bufferDays" | "deposit" | "deliveryFee" | "serviceOption" | "cancellationPolicy"
> & {
  key: string;
  owner: string;
  description: string;
  terms: string;
  typicalQty: [number, number];
  status?: "pending" | "rejected";
  rejectionReason?: string;
};

const noService = { kind: "none", fee: 0, feeType: "per_booking" } as const;

export const ITEMS: ItemSeed[] = [
  {
    key: "plastic-chair", owner: "demo", name: "Plastic chairs with armrests (white)", category: "Event Equipment", brand: "RFL", model: "Classic armchair", condition: "Good",
    rentalPrice: 25, rentalType: "daily", totalQuantity: 600, bufferDays: 1, deposit: 3000, deliveryFee: 1200, serviceOption: { kind: "setup", fee: 1500, feeType: "per_booking" }, cancellationPolicy: "moderate", typicalQty: [80, 300],
    description: "Sturdy white plastic armchairs for holud, wedding receptions, milad and community events. Cleaned after every rental and delivered stacked in covered vans. Setup crew can arrange rows or banquet layouts for you.",
    terms: "Count the chairs at handover and return. Broken chairs are charged at ৳450 each from the deposit. Keep chairs away from open fire and cooking areas.",
  },
  {
    key: "cushioned-banquet-chair", owner: "bismillah", name: "Cushioned banquet chairs with covers", category: "Event Equipment", brand: "Hatil", model: "Banquet steel frame", condition: "Like new",
    rentalPrice: 70, rentalType: "daily", totalQuantity: 300, bufferDays: 1, deposit: 5000, deliveryFee: 1500, serviceOption: { kind: "setup", fee: 2000, feeType: "per_booking" }, cancellationPolicy: "moderate", typicalQty: [50, 200],
    description: "Padded banquet chairs with washable white or gold covers and sashes, ideal for wedding receptions, walima and corporate dinners. Covers are laundered after each booking.",
    terms: "Stains that need special cleaning are charged ৳150 per cover. Chairs must stay indoors or under shamiana cover.",
  },
  {
    key: "round-table", owner: "bismillah", name: "Round banquet tables (8 seater)", category: "Event Equipment", brand: "Local make", model: "5 ft round, folding legs", condition: "Good",
    rentalPrice: 350, rentalType: "daily", totalQuantity: 80, bufferDays: 1, deposit: 4000, deliveryFee: 1500, serviceOption: { kind: "setup", fee: 1500, feeType: "per_booking" }, cancellationPolicy: "moderate", typicalQty: [10, 40],
    description: "Five-foot round tables that seat eight comfortably, with white tablecloths included. A standard choice for wedding dinners and aqiqah lunches.",
    terms: "Tablecloths are included. Burn marks or deep scratches are charged from the deposit at repair cost.",
  },
  {
    key: "shamiana-section", owner: "bismillah", name: "Shamiana section, 20 x 20 ft, waterproof", category: "Event Equipment", brand: "Bismillah", model: "Waterproof pandal", condition: "Good",
    rentalPrice: 3500, rentalType: "daily", totalQuantity: 16, bufferDays: 1, deposit: 10000, deliveryFee: 2500, serviceOption: { kind: "setup", fee: 1200, feeType: "per_day" }, cancellationPolicy: "strict", typicalQty: [2, 8],
    description: "Colourful waterproof shamiana sections, 400 sq ft each, joined together for rooftop and courtyard events. Includes bamboo or steel poles, side walls and our crew to put it up and take it down.",
    terms: "Setup needs vehicle access within 50 metres. No nails or tape on the fabric. Storm damage is shared 50/50 after inspection.",
  },
  {
    key: "stage-platform", owner: "ctg", name: "Stage platform with backdrop frame", category: "Event Equipment", brand: "Chattogram Event Supply", model: "16 x 12 ft modular", condition: "Good",
    rentalPrice: 6000, rentalType: "daily", totalQuantity: 4, bufferDays: 1, deposit: 15000, deliveryFee: 3000, serviceOption: { kind: "setup", fee: 3000, feeType: "per_booking" }, cancellationPolicy: "strict", typicalQty: [1, 1],
    description: "A modular 16 x 12 ft stage with carpet, steps and a frame for your backdrop. Used for holud stages, school programmes and corporate launches.",
    terms: "Maximum 20 people on stage. Decoration on the frame is your responsibility; the crew removes it at pickup.",
  },
  {
    key: "chafing-dish", owner: "bismillah", name: "Chafing dishes (stainless steel)", category: "Catering & Kitchen", brand: "Sunnex", model: "9 litre rectangular", condition: "Good",
    rentalPrice: 250, rentalType: "daily", totalQuantity: 60, bufferDays: 0, deposit: 3000, deliveryFee: 800, serviceOption: noService, cancellationPolicy: "flexible", typicalQty: [6, 24],
    description: "Stainless steel chafing dishes with lids and fuel holders, keeping biryani, rezala and roast warm on the buffet line.",
    terms: "Return cleaned of food. Dents are charged at ৳600 per dish.",
  },
  {
    key: "deg-cooking-pot", owner: "demo", name: "Deg cooking pots, 50 litre", category: "Catering & Kitchen", brand: "Local make", model: "Aluminium deg with lid", condition: "Good",
    rentalPrice: 400, rentalType: "daily", totalQuantity: 30, bufferDays: 1, deposit: 3000, deliveryFee: 800, serviceOption: noService, cancellationPolicy: "flexible", typicalQty: [2, 10],
    description: "Heavy aluminium degs for cooking biryani, tehari and khichuri for large gatherings. Each pot serves about 80 to 100 people.",
    terms: "Return scrubbed. Pots blackened beyond normal use are charged a ৳300 cleaning fee.",
  },
  {
    key: "pa-sound-system", owner: "soundwave", name: "PA sound system 2,000 W with operator", category: "Sound & Lighting", brand: "JBL", model: "EON715 pair + Yamaha MG10XU mixer", condition: "Like new",
    rentalPrice: 6500, rentalType: "daily", totalQuantity: 6, bufferDays: 0, deposit: 15000, deliveryFee: 1500, serviceOption: { kind: "operator", fee: 2500, feeType: "per_day" }, cancellationPolicy: "moderate", typicalQty: [1, 2],
    description: "A pair of powered speakers on stands, a 10-channel mixer, two wired microphones and all cables. Covers events of up to 400 guests. Add our operator to run it for the whole programme.",
    terms: "Power from a stable line or generator only. Liquid damage is charged at repair cost from the deposit.",
  },
  {
    key: "wireless-microphone", owner: "soundwave", name: "Wireless microphone set (2 handheld)", category: "Sound & Lighting", brand: "Sennheiser", model: "Evolution wireless, 2 handheld", condition: "Good",
    rentalPrice: 900, rentalType: "daily", totalQuantity: 10, bufferDays: 0, deposit: 8000, deliveryFee: 500, serviceOption: noService, cancellationPolicy: "flexible", typicalQty: [1, 3],
    description: "Two handheld wireless microphones with a dual receiver, batteries included. Clear sound for speeches, nasheed and stage programmes.",
    terms: "Batteries are included for one day; extra days are your responsibility. Lost microphones are charged at ৳12,000.",
  },
  {
    key: "led-par-light", owner: "soundwave", name: "LED par lights (RGBW)", category: "Sound & Lighting", brand: "Chauvet", model: "SlimPAR 56", condition: "Good",
    rentalPrice: 500, rentalType: "daily", totalQuantity: 40, bufferDays: 0, deposit: 6000, deliveryFee: 800, serviceOption: { kind: "setup", fee: 1500, feeType: "per_booking" }, cancellationPolicy: "flexible", typicalQty: [8, 24],
    description: "Colour-changing LED par lights for stage wash and uplighting walls and trees. Controlled by DMX or set to slow colour fades.",
    terms: "Rigging is done by our crew when setup is booked. Do not cover the vents.",
  },
  {
    key: "moving-head-light", owner: "soundwave", name: "Moving head beam lights", category: "Sound & Lighting", brand: "Beam", model: "230 W 7R", condition: "Good",
    rentalPrice: 1800, rentalType: "daily", totalQuantity: 8, bufferDays: 0, deposit: 12000, deliveryFee: 1000, serviceOption: { kind: "operator", fee: 2000, feeType: "per_day" }, cancellationPolicy: "moderate", typicalQty: [2, 6],
    description: "Sharp beam moving heads for receptions, concerts and DJ nights, with a light desk and our operator on request.",
    terms: "Operated only by our technician or an approved operator. Lamp damage from power surges is charged at cost.",
  },
  {
    key: "fairy-lights", owner: "demo", name: "Warm fairy lights, 100 m", category: "Decoration & Party", brand: "Local make", model: "Warm white LED string", condition: "Good",
    rentalPrice: 600, rentalType: "daily", totalQuantity: 30, bufferDays: 0, deposit: 2000, deliveryFee: 800, serviceOption: { kind: "setup", fee: 1000, feeType: "per_booking" }, cancellationPolicy: "flexible", typicalQty: [4, 15],
    description: "100-metre warm white LED strings for rooftops, gates and trees. The classic biye bari glow, with our crew to hang them if you like.",
    terms: "Do not cut or join strings. Return untangled on the reels provided.",
  },
  {
    key: "generator-20kva", owner: "powerup", name: "Silent diesel generator 20 kVA with operator", category: "Power & Generators", brand: "Aurora", model: "20 kVA silent canopy", condition: "Good",
    rentalPrice: 9500, rentalType: "daily", totalQuantity: 6, bufferDays: 0, deposit: 20000, deliveryFee: 2500, serviceOption: { kind: "operator", fee: 1500, feeType: "per_day" }, cancellationPolicy: "moderate", typicalQty: [1, 1],
    description: "A soundproof 20 kVA generator, enough for a full community centre or rooftop event with lights, fans and sound. Diesel for 8 hours included; our operator stays on site.",
    terms: "Placed at least 10 metres from guests. Fuel beyond 8 hours is billed at the pump price.",
  },
  {
    key: "generator-60kva", owner: "powerup", name: "Silent diesel generator 60 kVA with operator", category: "Power & Generators", brand: "Cummins", model: "60 kVA silent canopy", condition: "Good",
    rentalPrice: 19000, rentalType: "daily", totalQuantity: 3, bufferDays: 0, deposit: 40000, deliveryFee: 4000, serviceOption: { kind: "operator", fee: 2000, feeType: "per_day" }, cancellationPolicy: "strict", typicalQty: [1, 1],
    description: "Heavy-duty 60 kVA backup for large weddings, convention halls, concerts and film shoots. Runs air coolers, lighting rigs and sound together.",
    terms: "Needs truck access. A site visit is recommended for loads above 40 kVA.",
  },
  {
    key: "portable-generator-3kva", owner: "powerup", name: "Portable inverter generator 3 kVA", category: "Power & Generators", brand: "DeWalt", model: "Petrol inverter generator", condition: "Good",
    rentalPrice: 2200, rentalType: "daily", totalQuantity: 10, bufferDays: 0, deposit: 8000, deliveryFee: 800, serviceOption: noService, cancellationPolicy: "flexible", typicalQty: [1, 2],
    description: "A compact petrol generator for small gatherings, shops and outdoor shoots during load-shedding. Runs lights, fans and a small sound system.",
    terms: "Returned with the same fuel level. Never run indoors.",
  },
  {
    key: "air-cooler", owner: "powerup", name: "Evaporative air coolers", category: "Power & Generators", brand: "Symphony", model: "Desert air cooler", condition: "Good",
    rentalPrice: 1200, rentalType: "daily", totalQuantity: 24, bufferDays: 0, deposit: 3000, deliveryFee: 1000, serviceOption: noService, cancellationPolicy: "flexible", typicalQty: [2, 10],
    description: "60-litre evaporative coolers that make summer weddings and community centres comfortable. Wheels and long cables included.",
    terms: "Fill with clean water only and drain before return.",
  },
  {
    key: "stand-fan", owner: "demo", name: "Stand fans, 18 inch", category: "Power & Generators", brand: "Hatari", model: "18 inch stand fan", condition: "Good",
    rentalPrice: 250, rentalType: "daily", totalQuantity: 60, bufferDays: 0, deposit: 2000, deliveryFee: 800, serviceOption: noService, cancellationPolicy: "flexible", typicalQty: [6, 25],
    description: "Pedestal fans for shamiana, mosque gatherings and home events. Three speeds and oscillation, with extension boards on request.",
    terms: "Broken blades are charged at ৳300.",
  },
  {
    key: "mirrorless-camera", owner: "lensrent", name: "Sony A7 IV mirrorless camera with 24-105 mm lens", category: "Photography Equipment", brand: "Sony", model: "ILCE-7M4 + FE 24-105 mm F4 G", condition: "Like new",
    rentalPrice: 3000, rentalType: "daily", totalQuantity: 3, bufferDays: 0, deposit: 40000, deliveryFee: 300, serviceOption: noService, cancellationPolicy: "moderate", typicalQty: [1, 1],
    description: "Full-frame body with a professional zoom lens, two batteries, charger and a 128 GB card. A favourite for wedding coverage and short films.",
    terms: "NID required at handover. Sand and water damage is charged at repair cost. Sensor cleaning is free.",
  },
  {
    key: "camera-drone", owner: "lensrent", name: "DJI Mini 4 Pro drone kit", category: "Photography Equipment", brand: "DJI", model: "Mini 4 Pro Fly More", condition: "Like new",
    rentalPrice: 3500, rentalType: "daily", totalQuantity: 2, bufferDays: 1, deposit: 50000, deliveryFee: 300, serviceOption: { kind: "operator", fee: 4000, feeType: "per_day" }, cancellationPolicy: "strict", typicalQty: [1, 1],
    description: "Lightweight drone with three batteries and an RC controller for aerial wedding shots and real estate videos. Book our licensed pilot if you have not flown before.",
    terms: "Fly only where permitted and never over crowds. Crash damage is charged at repair cost.",
  },
  {
    key: "studio-light-kit", owner: "lensrent", name: "Studio strobe light kit (3 heads)", category: "Photography Equipment", brand: "Local make", model: "3 strobe heads with softboxes", condition: "Good",
    rentalPrice: 1800, rentalType: "daily", totalQuantity: 4, bufferDays: 0, deposit: 15000, deliveryFee: 500, serviceOption: noService, cancellationPolicy: "flexible", typicalQty: [1, 2],
    description: "Three studio strobes with softboxes, stands and a wireless trigger for product shoots, portraits and catalogues.",
    terms: "Modelling lamps are consumables. Broken flash tubes are charged at ৳3,500.",
  },
  {
    key: "camera-gimbal", owner: "lensrent", name: "Camera gimbal stabiliser", category: "Photography Equipment", brand: "DJI", model: "RS 4 Pro", condition: "Good",
    rentalPrice: 1200, rentalType: "daily", totalQuantity: 3, bufferDays: 0, deposit: 20000, deliveryFee: 300, serviceOption: noService, cancellationPolicy: "flexible", typicalQty: [1, 1],
    description: "Three-axis stabiliser for smooth walking shots at weddings and events. Supports full-frame cameras with zoom lenses.",
    terms: "Balance the camera before powering on. Motor damage from overloading is charged at cost.",
  },
  {
    key: "scaffolding-set", owner: "buildeasy", name: "Steel scaffolding set (frame system)", category: "Construction Equipment", brand: "Local make", model: "H-frame, 6 sets", condition: "Fair",
    rentalPrice: 4000, rentalType: "weekly", totalQuantity: 12, bufferDays: 1, deposit: 10000, deliveryFee: 2500, serviceOption: { kind: "setup", fee: 3000, feeType: "per_booking" }, cancellationPolicy: "moderate", typicalQty: [2, 6],
    description: "H-frame steel scaffolding with braces and planks for painting, plastering and repairs up to three storeys. Priced per set per week.",
    terms: "Erect on level ground with base plates. Missing clamps are charged at ৳250 each.",
  },
  {
    key: "concrete-mixer", owner: "buildeasy", name: "Concrete mixer, 1 bag", category: "Construction Equipment", brand: "KEECO", model: "1-bag diesel mixer", condition: "Good",
    rentalPrice: 2500, rentalType: "daily", totalQuantity: 4, bufferDays: 0, deposit: 15000, deliveryFee: 2000, serviceOption: { kind: "operator", fee: 1000, feeType: "per_day" }, cancellationPolicy: "flexible", typicalQty: [1, 1],
    description: "One-bag diesel mixer for roof casting, floors and small building work. Our operator can run it for the day.",
    terms: "Wash out the drum before return or pay a ৳1,000 cleaning fee.",
  },
  {
    key: "rotary-hammer", owner: "buildeasy", name: "Rotary hammer drill (Milwaukee)", category: "Construction Equipment", brand: "Milwaukee", model: "SDS-plus rotary hammer", condition: "Good",
    rentalPrice: 700, rentalType: "daily", totalQuantity: 6, bufferDays: 0, deposit: 8000, deliveryFee: 300, serviceOption: noService, cancellationPolicy: "flexible", typicalQty: [1, 2],
    description: "SDS-plus rotary hammer with chisel function and a set of bits for drilling concrete and light demolition.",
    terms: "Bits are consumables and charged if broken. Use the side handle at all times.",
  },
  {
    key: "pickup-van", owner: "ctg", name: "Covered pickup van with driver", category: "Vehicles & Transportation", brand: "Tata", model: "Mini Ace covered van", condition: "Good",
    rentalPrice: 5000, rentalType: "daily", totalQuantity: 3, bufferDays: 0, deposit: 5000, deliveryFee: 0, serviceOption: noService, cancellationPolicy: "moderate", typicalQty: [1, 1],
    description: "A covered pickup with a driver for moving event gear, furniture or stock within the city for a full day. Fuel for 100 km included.",
    terms: "Tolls and parking are paid by the customer. Overtime beyond 10 hours is ৳500 per hour.",
  },
  {
    key: "power-tiller", owner: "agrohire", name: "Power tiller (two-wheel tractor)", category: "Agriculture Equipment", brand: "Dongfeng", model: "DF-12L", condition: "Fair",
    rentalPrice: 2500, rentalType: "daily", totalQuantity: 4, bufferDays: 1, deposit: 10000, deliveryFee: 1500, serviceOption: { kind: "operator", fee: 800, feeType: "per_day" }, cancellationPolicy: "flexible", typicalQty: [1, 1],
    description: "A 12 hp power tiller for land preparation before Boro and Aman seasons. Book with our operator, or self-operate with experience.",
    terms: "Diesel is paid by the customer. Tines damaged by stones or rubble are charged at cost.",
  },
  {
    key: "water-pump", owner: "agrohire", name: "Diesel irrigation water pump", category: "Agriculture Equipment", brand: "Kirloskar", model: "3 inch centrifugal", condition: "Good",
    rentalPrice: 900, rentalType: "daily", totalQuantity: 6, bufferDays: 0, deposit: 5000, deliveryFee: 800, serviceOption: noService, cancellationPolicy: "flexible", typicalQty: [1, 2],
    description: "A 3-inch diesel pump for irrigation, pond draining and flood water removal, with suction and delivery hoses.",
    terms: "Run with a clean intake strainer. Hoses cut or burnt are charged at cost.",
    status: "pending",
  },
  {
    key: "projector", owner: "ctg", name: "Full HD projector with 120 inch screen", category: "Electronics", brand: "Panasonic", model: "PT-VMZ71 + tripod screen", condition: "Like new",
    rentalPrice: 2500, rentalType: "daily", totalQuantity: 4, bufferDays: 0, deposit: 15000, deliveryFee: 600, serviceOption: { kind: "setup", fee: 800, feeType: "per_booking" }, cancellationPolicy: "flexible", typicalQty: [1, 2],
    description: "A bright 4,000-lumen projector with a 120-inch tripod screen for seminars, wedding slideshows and match screenings.",
    terms: "Use only in shaded areas. Lamp hours beyond 10 per day are billed at ৳100 per hour.",
  },
  {
    key: "led-tv", owner: "demo", name: "43 inch LED TV with table stand", category: "Electronics", brand: "Mirai", model: "43 inch Full HD LED", condition: "Like new",
    rentalPrice: 3000, rentalType: "daily", totalQuantity: 4, bufferDays: 0, deposit: 25000, deliveryFee: 800, serviceOption: { kind: "setup", fee: 500, feeType: "per_booking" }, cancellationPolicy: "moderate", typicalQty: [1, 2],
    description: "A 55-inch 4K TV on a floor stand for reception slideshows, live streams of the nikah, trade fair stalls and match nights.",
    terms: "Screen cracks are charged at panel replacement cost. Keep away from rain.",
    status: "pending",
  },
  {
    key: "laptop", owner: "buildeasy", name: "Business laptop (Core i5, 16 GB)", category: "Electronics", brand: "Lenovo", model: "ThinkPad E14 Gen 5", condition: "Good",
    rentalPrice: 3500, rentalType: "weekly", totalQuantity: 6, bufferDays: 1, deposit: 20000, deliveryFee: 300, serviceOption: noService, cancellationPolicy: "flexible", typicalQty: [1, 3],
    description: "Business laptops with Windows 11 and Office for trainings, exam centres, temporary staff and event registration desks.",
    terms: "Data is wiped after every rental. Do not install software that needs admin rights.",
    status: "rejected",
    rejectionReason: "Photos show a different model from the one listed. Please upload photos of the actual laptops.",
  },
  {
    key: "stage-sofa", owner: "phoolkoli", name: "Tufted stage sofa for bride and groom", category: "Decoration & Party", brand: "Phoolkoli", model: "Tufted velvet, 3 seater", condition: "Like new",
    rentalPrice: 4500, rentalType: "daily", totalQuantity: 6, bufferDays: 1, deposit: 10000, deliveryFee: 1500, serviceOption: { kind: "setup", fee: 1500, feeType: "per_booking" }, cancellationPolicy: "moderate", typicalQty: [1, 1],
    description: "A tufted three-seater velvet sofa for the bride and groom at holud, wedding and reception stages. Delivered wrapped and placed on your stage by our crew.",
    terms: "No mehendi or turmeric paste on the upholstery. Stains that need professional cleaning are charged from the deposit.",
  },
  {
    key: "photo-booth", owner: "phoolkoli", name: "Photo booth with instant prints and operator", category: "Decoration & Party", brand: "Canon", model: "EOS 2000D booth with DNP printer", condition: "Good",
    rentalPrice: 2500, rentalType: "hourly", totalQuantity: 2, bufferDays: 0, deposit: 10000, deliveryFee: 1000, serviceOption: noService, cancellationPolicy: "moderate", typicalQty: [1, 1],
    description: "A photo booth with ring light, props, a custom frame with your names and date, and unlimited 4 x 6 prints. Our operator runs it for the hours you book.",
    terms: "Minimum booking is 2 hours. Power point needed within 10 metres. Props lost during the event are charged at cost.",
  },
  {
    key: "flower-stand", owner: "phoolkoli", name: "Tall flower vases on plinths (pair)", category: "Decoration & Party", brand: "Local make", model: "Glass vase on white plinth", condition: "Good",
    rentalPrice: 600, rentalType: "daily", totalQuantity: 20, bufferDays: 0, deposit: 3000, deliveryFee: 800, serviceOption: noService, cancellationPolicy: "flexible", typicalQty: [2, 8],
    description: "A pair of tall glass vases on white plinths, filled with artificial flowers, to line an aisle, a gate or the stage edge.",
    terms: "Chipped or broken vases are charged at ৳900 each. Keep away from candles and open flames.",
  },
  {
    key: "gas-burner", owner: "demo", name: "Industrial gas burner with stand", category: "Catering & Kitchen", brand: "Local make", model: "Cast iron burner on steel stand", condition: "Good",
    rentalPrice: 500, rentalType: "daily", totalQuantity: 10, bufferDays: 0, deposit: 3000, deliveryFee: 800, serviceOption: noService, cancellationPolicy: "flexible", typicalQty: [1, 4],
    description: "A heavy single-ring burner on a steel stand with regulator and hose, strong enough for a 50 litre deg. Pair with our pots for biryani and tehari for big gatherings.",
    terms: "Gas cylinders are not included. Use outdoors or in a well-ventilated area only.",
  },
  {
    key: "cool-box", owner: "ctg", name: "Insulated cool box, 120 litre", category: "Catering & Kitchen", brand: "Local make", model: "Steel chest cooler", condition: "Good",
    rentalPrice: 300, rentalType: "daily", totalQuantity: 15, bufferDays: 0, deposit: 2000, deliveryFee: 600, serviceOption: noService, cancellationPolicy: "flexible", typicalQty: [2, 6],
    description: "Large insulated cool boxes that keep drinks, borhani and desserts cold for a whole day with ice.",
    terms: "Return drained and dry. Cracked lids are charged at ৳1,200.",
  },
  {
    key: "fog-machine", owner: "soundwave", name: "Fog machine with fluid", category: "Sound & Lighting", brand: "Martin", model: "Magnum series", condition: "Good",
    rentalPrice: 1200, rentalType: "daily", totalQuantity: 4, bufferDays: 0, deposit: 5000, deliveryFee: 500, serviceOption: noService, cancellationPolicy: "moderate", typicalQty: [1, 2],
    description: "A 1,500 W fog machine with wireless remote and one litre of fluid, for stage entries, dance floors and concerts.",
    terms: "Check with the venue's fire alarm first. Use only the fluid we supply.",
  },
  {
    key: "ips-inverter", owner: "powerup", name: "IPS inverter with battery, 1,000 VA", category: "Power & Generators", brand: "Luminous", model: "1,000 VA IPS with Inverlast tubular battery", condition: "Good",
    rentalPrice: 3500, rentalType: "monthly", totalQuantity: 12, bufferDays: 1, deposit: 8000, deliveryFee: 1000, serviceOption: { kind: "setup", fee: 500, feeType: "per_booking" }, cancellationPolicy: "moderate", typicalQty: [1, 2],
    description: "Keeps fans, lights and the router running through load-shedding. Runs four fans and six lights for about three hours. Installation by our electrician.",
    terms: "Do not connect air conditioners, irons or water heaters. Battery water is checked free once a month.",
  },
  {
    key: "telephoto-lens", owner: "lensrent", name: "Canon 70-200 mm f/2.8 telephoto lens", category: "Photography Equipment", brand: "Canon", model: "EF 70-200mm f/2.8L IS II USM", condition: "Like new",
    rentalPrice: 1800, rentalType: "daily", totalQuantity: 3, bufferDays: 0, deposit: 25000, deliveryFee: 0, serviceOption: noService, cancellationPolicy: "strict", typicalQty: [1, 1],
    description: "A fast telephoto zoom for stage candids, sports and wildlife, for Canon EF and RF bodies with an adapter. Comes with hood, caps and a padded pouch. Pickup from our Dhanmondi studio.",
    terms: "Lens is checked for scratches and fungus at return. Front element damage is charged at repair cost.",
  },
  {
    key: "ps5-console", owner: "lensrent", name: "PlayStation 5 with two controllers", category: "Electronics", brand: "Sony", model: "PS5 Slim disc edition", condition: "Like new",
    rentalPrice: 1000, rentalType: "daily", totalQuantity: 4, bufferDays: 0, deposit: 15000, deliveryFee: 500, serviceOption: noService, cancellationPolicy: "flexible", typicalQty: [1, 1],
    description: "A PS5 with two DualSense controllers and FIFA, Tekken and Gran Turismo installed. Popular for Eid get-togethers, birthdays and office game nights.",
    terms: "Do not sign out our account or buy content. Controller drift from drops is charged at ৳2,500.",
  },
  {
    key: "excavator", owner: "earthworks", name: "Mini excavator with operator", category: "Construction Equipment", brand: "JCB", model: "3 tonne mini excavator", condition: "Good",
    rentalPrice: 3000, rentalType: "hourly", totalQuantity: 2, bufferDays: 0, deposit: 20000, deliveryFee: 6000, serviceOption: noService, cancellationPolicy: "strict", typicalQty: [1, 1],
    description: "A three-tonne mini excavator with an experienced operator for foundations, pond digging, drains and site clearing. Fuel included in the hourly rate.",
    terms: "Minimum booking is 4 hours. Delivery covers the low-bed truck both ways. Underground lines must be marked before digging.",
  },
  {
    key: "plate-compactor", owner: "buildeasy", name: "Plate compactor (petrol)", category: "Construction Equipment", brand: "Local make", model: "90 kg vibratory plate", condition: "Good",
    rentalPrice: 1500, rentalType: "daily", totalQuantity: 3, bufferDays: 0, deposit: 8000, deliveryFee: 1000, serviceOption: noService, cancellationPolicy: "moderate", typicalQty: [1, 1],
    description: "A 90 kg vibratory plate for compacting sand, brick chips and soil before floors, driveways and paving.",
    terms: "Petrol is paid by the customer. Do not run on concrete or asphalt.",
    status: "pending",
  },
  {
    key: "microbus", owner: "ctg", name: "Microbus with driver, 11 seats", category: "Vehicles & Transportation", brand: "Toyota", model: "HiAce 2016", condition: "Good",
    rentalPrice: 7000, rentalType: "daily", totalQuantity: 3, bufferDays: 0, deposit: 5000, deliveryFee: 0, serviceOption: noService, cancellationPolicy: "moderate", typicalQty: [1, 1],
    description: "An air-conditioned microbus with a licensed driver for wedding guests, airport runs and day trips. Fuel for 150 km is included.",
    terms: "Tolls, parking and the driver's meals on long trips are paid by the customer. Overtime beyond 12 hours is ৳500 per hour.",
  },
  {
    key: "covered-van", owner: "earthworks", name: "Covered van, 1.5 ton, with driver", category: "Vehicles & Transportation", brand: "Tata", model: "Light truck with tarpaulin cover", condition: "Good",
    rentalPrice: 9000, rentalType: "daily", totalQuantity: 2, bufferDays: 0, deposit: 5000, deliveryFee: 0, serviceOption: { kind: "operator", fee: 1500, feeType: "per_day" }, cancellationPolicy: "moderate", typicalQty: [1, 1],
    description: "A covered 1.5 tonne van with driver for house shifting, event gear and shop stock. Add two loading helpers if you need them.",
    terms: "Fuel for 100 km included. Loading helpers are booked as the service option. Fragile items must be packed by the customer.",
  },
  {
    key: "paddy-thresher", owner: "agrohire", name: "Paddy thresher with operator", category: "Agriculture Equipment", brand: "Local make", model: "Diesel drum thresher", condition: "Good",
    rentalPrice: 700, rentalType: "hourly", totalQuantity: 3, bufferDays: 0, deposit: 5000, deliveryFee: 1500, serviceOption: noService, cancellationPolicy: "moderate", typicalQty: [1, 1],
    description: "A diesel drum thresher with operator for Boro and Aman harvests. Threshes about 8 to 10 maunds of paddy an hour.",
    terms: "Minimum booking is 3 hours. Diesel is included. The field must be reachable by a pickup.",
  },
  {
    key: "knapsack-sprayer", owner: "agrohire", name: "Power knapsack sprayer, 20 litre", category: "Agriculture Equipment", brand: "Local make", model: "2-stroke mist blower", condition: "Good",
    rentalPrice: 400, rentalType: "daily", totalQuantity: 8, bufferDays: 0, deposit: 2000, deliveryFee: 500, serviceOption: noService, cancellationPolicy: "flexible", typicalQty: [1, 3],
    description: "A petrol knapsack sprayer for pesticide, fungicide and fertiliser spraying on paddy, vegetables and orchards.",
    terms: "Rinse the tank with clean water after use. Wear a mask and gloves while spraying.",
  },
  {
    key: "hospital-bed", owner: "careathome", name: "Electric hospital bed with mattress", category: "Medical & Care", brand: "Pukang", model: "3-function electric with side rails", condition: "Good",
    rentalPrice: 6000, rentalType: "monthly", totalQuantity: 10, bufferDays: 2, deposit: 10000, deliveryFee: 1500, serviceOption: { kind: "setup", fee: 500, feeType: "per_booking" }, cancellationPolicy: "moderate", typicalQty: [1, 1],
    description: "An electric bed with head, foot and height adjustment, side rails and a waterproof mattress, for patients recovering at home. Assembled in your room by our team.",
    terms: "Sanitised before and after every rental. Motor damage from water is charged at repair cost.",
  },
  {
    key: "wheelchair", owner: "careathome", name: "Folding wheelchair", category: "Medical & Care", brand: "Kaiyang", model: "KY809 folding steel", condition: "Good",
    rentalPrice: 1200, rentalType: "weekly", totalQuantity: 20, bufferDays: 1, deposit: 3000, deliveryFee: 300, serviceOption: noService, cancellationPolicy: "flexible", typicalQty: [1, 1],
    description: "A light folding wheelchair with brakes and footrests, for hospital discharge, travel or recovery after surgery. Fits in a car boot.",
    terms: "Sanitised before every rental. Punctured tyres are repaired free; bent frames are charged at cost.",
  },
  {
    key: "oxygen-concentrator", owner: "careathome", name: "Oxygen concentrator, 5 litre", category: "Medical & Care", brand: "Invacare", model: "Perfecto2", condition: "Like new",
    rentalPrice: 4500, rentalType: "weekly", totalQuantity: 8, bufferDays: 1, deposit: 20000, deliveryFee: 500, serviceOption: { kind: "setup", fee: 500, feeType: "per_booking" }, cancellationPolicy: "moderate", typicalQty: [1, 1],
    description: "A 5 litre per minute oxygen concentrator with nasal cannula and humidifier, for patients on home oxygen. Our technician sets it up and shows the family how to use it.",
    terms: "Use only as prescribed by a doctor. Keep two feet from walls and away from cooking gas.",
  },
  {
    key: "nebulizer", owner: "careathome", name: "Compressor nebulizer machine", category: "Medical & Care", brand: "Boreal", model: "Compressor nebulizer", condition: "Good",
    rentalPrice: 500, rentalType: "weekly", totalQuantity: 10, bufferDays: 1, deposit: 2000, deliveryFee: 300, serviceOption: noService, cancellationPolicy: "flexible", typicalQty: [1, 1],
    description: "A compressor nebulizer with adult and child masks for asthma and chest infections. A new mask kit is included with every rental.",
    terms: "The mask kit is yours to keep. Return the compressor clean and dry.",
  },
  {
    key: "camping-tent", owner: "trailtent", name: "Camping tent, 4 person, waterproof", category: "Camping & Outdoor", brand: "Naturehike", model: "P-Series 4 person", condition: "Good",
    rentalPrice: 500, rentalType: "daily", totalQuantity: 12, bufferDays: 1, deposit: 3000, deliveryFee: 0, serviceOption: noService, cancellationPolicy: "flexible", typicalQty: [1, 3],
    description: "A double-wall dome tent for four with rainfly and groundsheet, ready for Sajek, Bandarban, Tanguar Haor or a beach night at Saint Martin's.",
    terms: "Return dry or pay a ৳200 drying fee. Torn mesh is charged at repair cost. Pickup from Zindabazar, Sylhet.",
  },
  {
    key: "sleeping-bag", owner: "trailtent", name: "Sleeping bag, comfort 10°C", category: "Camping & Outdoor", brand: "Naturehike", model: "U250 envelope", condition: "Good",
    rentalPrice: 150, rentalType: "daily", totalQuantity: 30, bufferDays: 1, deposit: 1000, deliveryFee: 0, serviceOption: noService, cancellationPolicy: "flexible", typicalQty: [2, 6],
    description: "Washable envelope sleeping bags rated for cool hill nights. Every bag is laundered between rentals.",
    terms: "Do not use inside the tent with wet clothes. Burns from fires are charged at ৳1,000.",
  },
  {
    key: "camping-stove", owner: "trailtent", name: "Portable gas camping stove with pot set", category: "Camping & Outdoor", brand: "Fire-Maple", model: "FMS-117T with pot set", condition: "Good",
    rentalPrice: 200, rentalType: "daily", totalQuantity: 10, bufferDays: 0, deposit: 1500, deliveryFee: 0, serviceOption: noService, cancellationPolicy: "flexible", typicalQty: [1, 2],
    description: "A compact stove with piezo ignition and a three-piece pot set for tea, noodles and khichuri on the trail.",
    terms: "Gas canisters are sold separately at the pickup counter. Never use inside a closed tent.",
  },
  {
    key: "trekking-backpack", owner: "trailtent", name: "Trekking backpack, 60 litre", category: "Camping & Outdoor", brand: "Deuter", model: "Aircontact 55+10", condition: "Good",
    rentalPrice: 250, rentalType: "daily", totalQuantity: 10, bufferDays: 0, deposit: 2500, deliveryFee: 0, serviceOption: noService, cancellationPolicy: "flexible", typicalQty: [1, 3],
    description: "An adjustable 60 litre trekking pack with rain cover and hip belt, for multi-day hikes to Keokradong or Nafakhum.",
    terms: "Return emptied. Broken buckles are charged at ৳300 each.",
  },
  {
    key: "walkie-talkie", owner: "soundwave", name: "Walkie-talkie set (4 radios)", category: "Electronics", brand: "Icom", model: "Licence-free handheld radios", condition: "Good",
    rentalPrice: 1500, rentalType: "daily", totalQuantity: 5, bufferDays: 0, deposit: 8000, deliveryFee: 500, serviceOption: noService, cancellationPolicy: "flexible", typicalQty: [1, 2],
    description: "Four radios with earpieces and a multi-charger, for wedding coordinators, event crews, school sports days and site teams. Range of about two kilometres in the open.",
    terms: "Radios are counted at handover and return. A lost radio is charged at ৳9,000.",
  },
  {
    key: "vr-headset", owner: "lensrent", name: "VR headset with games", category: "Electronics", brand: "Meta", model: "Quest 2 128 GB", condition: "Like new",
    rentalPrice: 1500, rentalType: "daily", totalQuantity: 3, bufferDays: 0, deposit: 20000, deliveryFee: 500, serviceOption: noService, cancellationPolicy: "flexible", typicalQty: [1, 1],
    description: "A standalone VR headset with Beat Saber and a roller coaster pack installed, for birthday parties, office fun days and product launches.",
    terms: "Lens scratches are charged at repair cost. Clean the face cushion after each user with the wipes provided.",
  },
  {
    key: "bbq-grill", owner: "demo", name: "Charcoal BBQ grill with tools", category: "Catering & Kitchen", brand: "Local make", model: "3 ft steel drum grill", condition: "Good",
    rentalPrice: 800, rentalType: "daily", totalQuantity: 6, bufferDays: 1, deposit: 3000, deliveryFee: 600, serviceOption: noService, cancellationPolicy: "flexible", typicalQty: [1, 2],
    description: "A three-foot charcoal grill with skewers, tongs and a wire brush for rooftop BBQ nights, winter picnics and Eid get-togethers.",
    terms: "Charcoal is not included. Return scraped clean or pay a ৳300 cleaning fee.",
  },
  {
    key: "popcorn-machine", owner: "phoolkoli", name: "Popcorn machine with cart", category: "Decoration & Party", brand: "Local make", model: "8 oz kettle on wheeled cart", condition: "Good",
    rentalPrice: 1500, rentalType: "daily", totalQuantity: 3, bufferDays: 0, deposit: 5000, deliveryFee: 800, serviceOption: noService, cancellationPolicy: "flexible", typicalQty: [1, 1],
    description: "A kettle popcorn machine on a cart with 100 paper bags, a favourite at birthdays, school fairs and office fun days.",
    terms: "Corn and oil are not included. Unplug and let it cool before moving the cart.",
  },
  {
    key: "bouncy-castle", owner: "phoolkoli", name: "Bouncy castle with blower", category: "Decoration & Party", brand: "Local make", model: "12 x 12 ft inflatable", condition: "Good",
    rentalPrice: 4000, rentalType: "daily", totalQuantity: 2, bufferDays: 1, deposit: 8000, deliveryFee: 1500, serviceOption: { kind: "setup", fee: 1000, feeType: "per_booking" }, cancellationPolicy: "moderate", typicalQty: [1, 1],
    description: "A colourful bouncy castle for up to six children at a time, with an electric blower and ground sheet. Our crew can set it up and anchor it for you.",
    terms: "Children must be supervised by an adult at all times. No shoes, food or sharp objects inside.",
  },
  {
    key: "cricket-kit", owner: "khelaghor", name: "Cricket kit (bats, pads, helmets, stumps)", category: "Sports & Fitness", brand: "SG", model: "Club kit for two batters", condition: "Good",
    rentalPrice: 800, rentalType: "daily", totalQuantity: 6, bufferDays: 0, deposit: 4000, deliveryFee: 300, serviceOption: noService, cancellationPolicy: "flexible", typicalQty: [1, 2],
    description: "Two bats, two pairs of pads, gloves, two helmets, stumps and a leather ball. Enough for a friendly match or a para tournament.",
    terms: "Cracked bats from tape balls on the wrong side are charged at ৳1,500.",
  },
  {
    key: "football-goal-set", owner: "khelaghor", name: "Portable football goals with 5 balls", category: "Sports & Fitness", brand: "Local make", model: "Two 12 x 6 ft folding goals", condition: "Good",
    rentalPrice: 1500, rentalType: "daily", totalQuantity: 4, bufferDays: 0, deposit: 5000, deliveryFee: 800, serviceOption: noService, cancellationPolicy: "flexible", typicalQty: [1, 1],
    description: "A pair of folding goals with nets and five size-5 balls, for school sports days, office tournaments and neighbourhood matches.",
    terms: "Do not hang on the crossbar. Lost balls are charged at ৳900 each.",
  },
  {
    key: "badminton-set", owner: "khelaghor", name: "Badminton set with net, poles and rackets", category: "Sports & Fitness", brand: "Yonex", model: "4 rackets, net and stand", condition: "Good",
    rentalPrice: 600, rentalType: "daily", totalQuantity: 6, bufferDays: 0, deposit: 3000, deliveryFee: 300, serviceOption: noService, cancellationPolicy: "flexible", typicalQty: [1, 2],
    description: "Four rackets, a tube of shuttles, a net and free-standing poles for winter badminton on the roof, in the lane or at a picnic.",
    terms: "Broken strings are restrung at cost. Shuttles are consumables.",
  },
  {
    key: "table-tennis-table", owner: "khelaghor", name: "Table tennis table with bats", category: "Sports & Fitness", brand: "Local make", model: "Folding 9 ft table", condition: "Good",
    rentalPrice: 1200, rentalType: "daily", totalQuantity: 3, bufferDays: 0, deposit: 6000, deliveryFee: 1000, serviceOption: noService, cancellationPolicy: "flexible", typicalQty: [1, 1],
    description: "A full-size folding table tennis table with net, four bats and balls, for office games days, clubs and family events.",
    terms: "Indoor or covered use only. Warped or chipped table tops are charged at repair cost.",
  },
  {
    key: "treadmill", owner: "khelaghor", name: "Motorised treadmill", category: "Sports & Fitness", brand: "Local make", model: "2 hp folding treadmill", condition: "Good",
    rentalPrice: 5000, rentalType: "monthly", totalQuantity: 4, bufferDays: 2, deposit: 15000, deliveryFee: 1500, serviceOption: { kind: "setup", fee: 500, feeType: "per_booking" }, cancellationPolicy: "moderate", typicalQty: [1, 1],
    description: "A folding home treadmill with incline, for doctor-advised walking or keeping fit through the monsoon. Delivered and set up in your room.",
    terms: "Maximum user weight 110 kg. Use a voltage stabiliser. Belt damage from misuse is charged at cost.",
  },
  {
    key: "football-field", owner: "khelaghor", name: "Football field for tournaments, full day", category: "Venues & Spaces", brand: "Khelaghor", model: "7-a-side turf with floodlights", condition: "Good",
    rentalPrice: 25000, rentalType: "daily", totalQuantity: 1, bufferDays: 0, deposit: 10000, deliveryFee: 0, serviceOption: noService, cancellationPolicy: "strict", typicalQty: [1, 1],
    description: "A 7-a-side artificial turf with floodlights, changing room and a scoreboard, booked for the whole day for tournaments, office leagues and school sports.",
    terms: "Studs must be turf-friendly. Play ends at 11 pm. Damage to nets or lights is charged from the deposit.",
  },
  {
    key: "community-hall", owner: "shapla", name: "Community hall for 300 guests", category: "Venues & Spaces", brand: "Shapla Halls", model: "Air-conditioned hall with stage", condition: "Good",
    rentalPrice: 45000, rentalType: "daily", totalQuantity: 1, bufferDays: 1, deposit: 20000, deliveryFee: 0, serviceOption: noService, cancellationPolicy: "strict", typicalQty: [1, 1],
    description: "An air-conditioned hall with a stage, generator backup, 300 chairs and a washing area for caterers. Used for holud, walima, aqiqah and seminars.",
    terms: "Outside caterers are welcome. Events end by 11 pm. Decoration must come down the same night.",
  },
  {
    key: "rooftop-space", owner: "shapla", name: "Rooftop event space with canopy", category: "Venues & Spaces", brand: "Shapla Halls", model: "3,000 sq ft rooftop", condition: "Good",
    rentalPrice: 18000, rentalType: "daily", totalQuantity: 1, bufferDays: 0, deposit: 10000, deliveryFee: 0, serviceOption: noService, cancellationPolicy: "strict", typicalQty: [1, 1],
    description: "A 3,000 sq ft rooftop with a fixed canopy, fairy lights, lift access and power points, for BBQ nights, birthdays and small holud events.",
    terms: "Sound off by 10:30 pm out of respect for neighbours. No open fire except in our BBQ corner.",
  },
  {
    key: "toolbox-kit", owner: "buildeasy", name: "Home tool kit with cordless drill", category: "Tools & DIY", brand: "Local make", model: "Cordless drill and 100-piece kit", condition: "Good",
    rentalPrice: 600, rentalType: "daily", totalQuantity: 8, bufferDays: 0, deposit: 5000, deliveryFee: 300, serviceOption: noService, cancellationPolicy: "flexible", typicalQty: [1, 1],
    description: "A cordless drill with two batteries, bits, screwdrivers, a hammer, pliers and a measuring tape, for moving house, hanging curtains and small repairs.",
    terms: "Every piece is counted at handover and return. Missing pieces are charged at cost.",
  },
  {
    key: "pressure-washer", owner: "buildeasy", name: "Pressure washer, 150 bar", category: "Tools & DIY", brand: "Local make", model: "Electric 150 bar washer", condition: "Good",
    rentalPrice: 1200, rentalType: "daily", totalQuantity: 4, bufferDays: 0, deposit: 6000, deliveryFee: 500, serviceOption: noService, cancellationPolicy: "flexible", typicalQty: [1, 1],
    description: "An electric pressure washer for cars, rooftops, water tanks and mossy walls before Eid or a paint job.",
    terms: "Use clean tap water only. Never point the jet at people or animals.",
  },
  {
    key: "aluminium-ladder", owner: "buildeasy", name: "Aluminium extension ladder, 24 ft", category: "Tools & DIY", brand: "Local make", model: "Two-section extension ladder", condition: "Good",
    rentalPrice: 500, rentalType: "daily", totalQuantity: 6, bufferDays: 0, deposit: 3000, deliveryFee: 500, serviceOption: noService, cancellationPolicy: "flexible", typicalQty: [1, 1],
    description: "A light two-section aluminium ladder that extends to 24 ft, for painting, putting up lights and cleaning high windows.",
    terms: "Always use on level ground with someone footing the ladder. Bent rungs are charged at repair cost.",
  },
];
