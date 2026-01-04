export interface Category {
    id: string;
    name: string;
    description: string;
  }
  
  export const categories: Category[] = [
    { id: "base", name: "מאפי בסיס", description: "בצקים ותבניות בסיסיות לאפייה" },
    { id: "tools", name: "כלים לאפייה", description: "תבניות, צנטרים, תבניות קאפקייקס" },
    { id: "fillings", name: "רטבים ומילויים", description: "קרמים, ריבות, סירופים" },
    { id: "decor", name: "צבעי מאכל וקישוטים", description: "אבקות צבע, ג'לים, סוכריות, פצפוצי שוקולד" },
    { id: "ingredients", name: "חומרי גלם מיוחדים", description: "חמאת קקאו, מטבעות שוקולד, סוכר גלוקוזה, פולי קפה" },
    { id: "disposables", name: "חד פעמי", description: "שקיות זילוף, כפפות, ניירות אפייה" },
  ];
