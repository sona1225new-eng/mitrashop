export const products = {
  featured: [
    { id: "esp32-board", name: "ESP32 Development Board with Wi-Fi + Bluetooth", category: "Boards & IoT", price: 799, oldPrice: 999, rating: "4.9", reviews: 128, badge: "BESTSELLER", image: "photo-1518770660439-4636190af475" },
    { id: "arduino-starter", name: "Arduino Starter Kit for Curious Makers", category: "Maker kits", price: 2499, oldPrice: 2999, rating: "4.8", reviews: 86, badge: "MAKER PICK", image: "photo-1581091226825-a6a2a5aee158" },
    { id: "raspberry-pi", name: "Raspberry Pi 5 — 8GB Single Board Computer", category: "Boards & IoT", price: 8499, rating: "4.9", reviews: 54, badge: "POPULAR", image: "photo-1597733336794-12d05021d510" },
    { id: "precision-toolkit", name: "Precision Electronics Tool Kit · 32-piece", category: "Tools & lab", price: 1299, oldPrice: 1599, rating: "4.7", reviews: 72, badge: "−19%", image: "photo-1581092160562-40aa08e78837" },
  ],
  recommended: [
    { id: "sensor-pack", name: "Smart Sensor & IoT Experiment Pack", category: "Maker kits", price: 1899, rating: "4.8", reviews: 39, badge: "PROJECT PICK", image: "photo-1519389950473-47ba0277781c" },
    { id: "breadboard-set", name: "Solderless Breadboard & Jumper Wire Set", category: "Components", price: 449, oldPrice: 599, rating: "4.6", reviews: 91, badge: "GREAT VALUE", image: "photo-1553406830-ef2513450d76" },
    { id: "multimeter", name: "Digital Multimeter for Your Workbench", category: "Tools & lab", price: 1499, rating: "4.7", reviews: 47, badge: "MAKER PICK", image: "photo-1581092334651-ddf26d9a09d0" },
    { id: "robotics-kit", name: "Mini Robotics Chassis & Motor Kit", category: "Maker kits", price: 999, oldPrice: 1199, rating: "4.8", reviews: 64, badge: "−17%", image: "photo-1485827404703-89b55fcc595e" },
  ],
  latest: [
    { id: "usb-hub", name: "USB-C Power & Connectivity Hub", category: "Components", price: 1199, rating: "4.6", reviews: 18, badge: "JUST IN", image: "photo-1625842268584-8f3296236761", isNew: true },
    { id: "smart-home-sensor", name: "Compact Smart Home Sensor Bundle", category: "Boards & IoT", price: 2199, rating: "4.8", reviews: 22, badge: "JUST IN", image: "photo-1558002038-1055907df827", isNew: true },
    { id: "weather-station", name: "Build Your Own Mini Weather Station", category: "Maker kits", price: 1599, oldPrice: 1799, rating: "4.7", reviews: 14, badge: "NEW KIT", image: "photo-1509391366360-2e959784a276", isNew: true },
    { id: "wireless-keyboard", name: "Wireless Keyboard for Your Setup", category: "Tools & lab", price: 1899, rating: "4.7", reviews: 31, badge: "JUST IN", image: "photo-1587829741301-dc798b83add3", isNew: true },
  ],
  readyMadeProjects: [
    { id: "smart-plant-watering-kit", slug: "smart-plant-watering-kit", name: "Smart Plant Watering IoT Kit", category: "Ready-made Projects", description: "Automated soil moisture irrigation kit with relay pump and Wi-Fi alerts.", image: "photo-1558002038-1055907df827", price: 1899, mrp: 2499, oldPrice: 2499, level: "Beginner", included: ["Hardware Kit", "Arduino Code", "PDF Guide"], rating: "4.9", reviews: 42, inStock: true },
    { id: "home-automation-esp32-kit", slug: "home-automation-esp32-kit", name: "4-Channel ESP32 Smart Home Kit", category: "Ready-made Projects", description: "Control AC appliances via mobile dashboard, voice assistant, or manual switches.", image: "photo-1518770660439-4636190af475", price: 2299, mrp: 2899, oldPrice: 2899, level: "Intermediate", included: ["ESP32 + Relay", "Source Code", "Wiring Docs"], rating: "4.8", reviews: 35, inStock: true },
    { id: "ultrasonic-obstacle-robot-kit", slug: "ultrasonic-obstacle-robot-kit", name: "Autonomous Obstacle Avoiding Robot", category: "Ready-made Projects", description: "2WD ultrasonic rover with motor driver, calibrated firmware, and chassis.", image: "photo-1485827404703-89b55fcc595e", price: 2149, mrp: 2699, oldPrice: 2699, level: "Beginner", included: ["Chassis + Motors", "C++ Firmware", "Video + PDF"], rating: "4.7", reviews: 28, inStock: true },
    { id: "iot-weather-station-kit", slug: "iot-weather-station-kit", name: "Cloud Weather & Air Quality Station", category: "Ready-made Projects", description: "Live temperature, humidity, AQI telemetry with OLED display and cloud logging.", image: "photo-1509391366360-2e959784a276", price: 2799, mrp: 3499, oldPrice: 3499, level: "Advanced", included: ["Sensors + OLED", "Cloud Code", "Circuit PDF"], rating: "4.9", reviews: 19, inStock: true },
  ],
};
