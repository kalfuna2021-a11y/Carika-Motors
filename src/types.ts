export interface Car {
  id: string;
  brand: string;
  model: string;
  year: number;
  category: string;
  price_start: number;
  engine: {
    type: string;
    horsepower: number;
    drive: string;
  };
  features: string[];
  status: 'Available' | 'Sold' | 'Reserved';
  images: string[];
  warranty: {
    type: string;
    duration_months: number;
  };
}

export interface Booking {
  id?: string;
  customer_name: string;
  phone: string;
  car_id: string;
  date: string;
  created_at: string;
}

export interface Message {
  role: 'user' | 'model';
  text: string;
  image?: string;
}
