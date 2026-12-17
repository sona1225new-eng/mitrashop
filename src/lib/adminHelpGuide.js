export const GETTING_STARTED_STEPS = [
  {
    id: "store-profile",
    title: "1. Store profile & logo set karein",
    description: "Settings → General mein store ka naam, support email, phone aur address update karein.",
    href: "/admin/settings/general",
  },
  {
    id: "integrations",
    title: "2. Cloudinary, Resend aur reCAPTCHA jodein",
    description: "Settings → Integrations aur reCAPTCHA tab mein API keys save karke enable karein.",
    href: "/admin/settings/integrations",
  },
  {
    id: "categories-media",
    title: "3. Categories aur Media library taiyar karein",
    description: "Apni product categories banayein aur Media library mein product/banner images upload karein.",
    href: "/admin/media",
  },
  {
    id: "products-projects",
    title: "4. Products aur Ready-made projects publish karein",
    description: "Name, price, category aur stock daal kar Publish dabayein (ya sirf naam se Draft save karein).",
    href: "/admin/products",
  },
  {
    id: "backup",
    title: "5. Pehla Backup .zip download karein",
    description: "Settings → Backup & restore mein jaakar store ka ek safe .zip backup save rakh lein.",
    href: "/admin/settings/backup",
  },
];

export const HELP_TOPICS = [
  {
    id: "products",
    title: "Products",
    subtitle: "Naye products add karna, draft/publish aur bulk CSV import",
    steps: [
      "Sidebar mein Products kholein aur '+ Add product' dabayein.",
      "Sirf Name daal kar 'Save draft' kar sakte hain (slug apne aap ban jayega).",
      "Publish karne ke liye Name, Price, Category aur Stock bharna zaroori hai; MRP, SKU, Description, Weight, Tags aur SEO optional hain.",
      "Images section mein 'Upload new' ya 'Choose from Media' use karein aur drag karke pehli (Main) image set karein.",
      "Ek saath kai products upload karne ke liye 'Import / Export' se sample CSV download karke bulk import chalayein.",
    ],
  },
  {
    id: "categories",
    title: "Categories",
    subtitle: "Category tree, parent-sub category aur storefront order",
    steps: [
      "Categories page par '+ Add category' dabayein.",
      "Naam daalein (slug auto-generate hota hai); agar sub-category banani hai to Parent category chunein.",
      "Image URL ya 'Choose from Media' se thumbnail lagayein aur Order number set karein.",
      "'Save draft' ya 'Publish' dabayein — published categories turant storefront header aur homepage par dikhengi.",
    ],
  },
  {
    id: "projects",
    title: "Ready-made projects",
    subtitle: "Kit options (Basic / Standard / Pro) aur includes list manage karna",
    steps: [
      "Sidebar mein 'Ready-made projects' kholein aur '+ Add project' par click karein.",
      "Draft save karne ke liye sirf Name zaroori hai; publish karne ke liye Category aur kam se kam 1 enabled Default kit option chahiye.",
      "Har kit option mein Price, optional MRP, Stock (ya Unlimited), aur 'Includes' (one item per line) daal sakte hain.",
      "Project slug badalne par purana URL apne aap naye slug par redirect ho jata hai.",
    ],
  },
  {
    id: "media",
    title: "Media library",
    subtitle: "Central image library, search, Where used aur safe delete",
    steps: [
      "Sidebar mein Media kholein; drag & drop ya 'Choose files' se ek saath kai images (JPG, PNG, WebP, GIF, max 5 MB) upload karein.",
      "Purani Cloudinary images laane ke liye upar 'Sync from Cloudinary' dabayein (duplicates skip ho jate hain).",
      "Kisi bhi image par click karke side panel mein Name, Alt text, Tags aur Type edit karein ya URL copy karein.",
      "'Where used' section dikhata hai ki image kis product, category ya blog mein lagi hai.",
      "Delete karne par agar image kahin use ho rahi ho to warning aati hai; confirm par Cloudinary aur database dono se hat jati hai.",
    ],
  },
  {
    id: "orders",
    title: "Orders",
    subtitle: "Order status update, timeline aur cancel/return requests",
    steps: [
      "Orders page par status ya date filter se orders dhundhein aur kisi order par click karke details kholein.",
      "Customer ka delivery address aur map link check karein.",
      "Status dropdown se 'Placed → Packed → Shipped → Out for delivery → Delivered' update karein — customer ko in-app notification aur email dono milte hain.",
      "Return/Exchange ya Cancel requests ko order detail ke andar se Approve ya Reject karein.",
    ],
  },
  {
    id: "customers",
    title: "Customers",
    subtitle: "Top customers, spend filter aur order history",
    steps: [
      "Customers page par Newest, Most orders ya Highest spend filter use karein.",
      "Top 10 customers par 'Top customer' badge dikhta hai.",
      "Kisi customer row par click karke unke saare orders dekh sakte hain.",
    ],
  },
  {
    id: "notifications",
    title: "Notifications",
    subtitle: "Admin bell alerts, event toggles aur customer broadcast",
    steps: [
      "Top bar ke bell icon har 30 seconds mein naye order, cancel/return, low stock aur contact messages check karta hai.",
      "Settings → Notifications mein har event ka in-app aur email toggle on/off kar sakte hain.",
      "Sabhi customers ko ek saath announcement bhejne ke liye Broadcast form use karein.",
    ],
  },
  {
    id: "emails",
    title: "Emails",
    subtitle: "Resend email logs, failed email resend aur ADMIN_NOTIFY_EMAIL",
    steps: [
      "Settings → Emails mein har automated email (order placed, status update, welcome, password reset, low stock) ka log dikhta hai.",
      "Agar koi email fail ho jaye to row ke aage 'Resend' button se dubara bhej sakte hain.",
      "Admin alert receiver email badalne ke liye ADMIN_NOTIFY_EMAIL setting update karein.",
    ],
  },
  {
    id: "settings",
    title: "Settings",
    subtitle: "General store profile, reCAPTCHA, Integrations aur SEO",
    steps: [
      "Settings → General se store name, logo URL, phone aur address update karein.",
      "Security tab mein Google reCAPTCHA v3 keys, aur Integrations tab mein Cloudinary, Resend aur Google OAuth configure karein.",
      "SEO tab mein har page ka Meta Title, Description aur Google Analytics ID set karein.",
    ],
  },
  {
    id: "backup",
    title: "Backup & restore",
    subtitle: "Store data ka .zip backup banana aur Merge/Replace restore",
    steps: [
      "Settings → Backup & restore kholein aur collections (ya Everything) chun kar 'Create backup (.zip)' dabayein.",
      "Backup .zip mein har collection ka JSON aur manifest.json hota hai; API keys aur password hashes surakshit tarike se excluded rehte hain.",
      "Restore karne ke liye .zip upload karein, pehle Preview table check karein, phir 'Merge' ya 'Replace' chunein.",
      "Replace par 'DELETE' type karna aur admin password zaroori hai — aur restore se pehle apne aap safety backup download hota hai.",
    ],
  },
  {
    id: "clear-data",
    title: "Clear data",
    subtitle: "Sample/demo data hatana ya collections reset karna",
    steps: [
      "Settings → Clear data kholein. Purane seeded items ko tag karne ke liye 'Tag legacy demo records' dabayein.",
      "'Sample / demo data only' select karne par sirf demo records hatenge; asli products aur orders surakshit rahenge.",
      "Clear dabane par 'DELETE' aur admin password maanga jata hai, aur delete se pehle full safety backup .zip download hota hai.",
      "Admin accounts, Store settings aur Integrations ki API keys kabhi delete nahi hotin.",
    ],
  },
];

export const HELP_FAQS = [
  {
    q: "Image upload nahi ho rahi ya 'Cloudinary is disabled' aa raha hai?",
    a: "Settings → Integrations mein jaakar Cloudinary toggle ON karein aur Cloud Name, API Key aur API Secret save karein.",
  },
  {
    q: "Product publish nahi ho raha hai, error aa raha hai?",
    a: "Draft save karne ke liye sirf Name zaroori hai, lekin Publish karne ke liye Name, Price, Category aur Stock charon bharna zaroori hai.",
  },
  {
    q: "Restore ya Clear data karte waqt galti ho jaye to kya karein?",
    a: "Har Replace ya Clear se pehle browser mein ek 'mitra-shop-safety-backup-...zip' file automatically download hoti hai. Settings → Backup & restore mein usse dubara upload karke data wapas la sakte hain.",
  },
  {
    q: "Emails nahi ja rahe hain?",
    a: "Settings → Integrations mein Resend API Key check karein aur Settings → Emails log mein failed row ka error dekh kar 'Resend' dabayein.",
  },
];
