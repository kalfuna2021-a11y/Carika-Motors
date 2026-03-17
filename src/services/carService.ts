import { 
  collection, 
  getDocs, 
  addDoc, 
  query, 
  where,
  doc,
  getDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage } from '../firebase';
import { Car, Booking } from '../types';

const CARS_COLLECTION = 'cars';
const BOOKINGS_COLLECTION = 'bookings';

export const getCars = async (): Promise<Car[]> => {
  const querySnapshot = await getDocs(collection(db, CARS_COLLECTION));
  return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Car));
};

export const getCarById = async (id: string): Promise<Car | null> => {
  const docRef = doc(db, CARS_COLLECTION, id);
  const docSnap = await getDoc(docRef);
  if (docSnap.exists()) {
    return { id: docSnap.id, ...docSnap.data() } as Car;
  }
  return null;
};

export const updateCar = async (id: string, data: Partial<Car>) => {
  const docRef = doc(db, CARS_COLLECTION, id);
  return await updateDoc(docRef, data);
};

export const addCar = async (car: Omit<Car, 'id'>) => {
  return await addDoc(collection(db, CARS_COLLECTION), car);
};

export const deleteCar = async (id: string) => {
  const docRef = doc(db, CARS_COLLECTION, id);
  return await deleteDoc(docRef);
};

export const uploadCarImage = async (carId: string, file: File): Promise<string> => {
  const storageRef = ref(storage, `cars/${carId}/${file.name}`);
  const snapshot = await uploadBytes(storageRef, file);
  return await getDownloadURL(snapshot.ref);
};

export const createBooking = async (booking: Omit<Booking, 'id' | 'created_at'>) => {
  return await addDoc(collection(db, BOOKINGS_COLLECTION), {
    ...booking,
    created_at: new Date().toISOString()
  });
};

// Initial data seeder
export const seedInitialData = async () => {
  try {
    const cars = await getCars();
    if (cars.length === 0) {
      const initialCars: Omit<Car, 'id'>[] = [
        {
          brand: "Mercedes",
          model: "GLE",
          year: 2022,
          category: "Luxury",
          price_start: 385000,
          engine: { type: "V6", horsepower: 362, drive: "AWD" },
          features: ["Leather Seats", "Panoramic Roof", "Adaptive Cruise Control", "360 Camera"],
          status: "Available",
          images: ["https://picsum.photos/seed/mercedes/800/600"],
          warranty: { type: "Agency", duration_months: 24 }
        },
        {
          brand: "BMW",
          model: "X5",
          year: 2023,
          category: "Luxury",
          price_start: 410000,
          engine: { type: "Inline-6", horsepower: 375, drive: "AWD" },
          features: ["M Sport Package", "Harman Kardon Sound", "Heads-up Display"],
          status: "Available",
          images: ["https://picsum.photos/seed/bmw/800/600"],
          warranty: { type: "Agency", duration_months: 36 }
        },
        {
          brand: "Range Rover",
          model: "Sport",
          year: 2021,
          category: "Luxury",
          price_start: 350000,
          engine: { type: "V8", horsepower: 518, drive: "AWD" },
          features: ["Air Suspension", "Meridian Sound", "Off-road Pack"],
          status: "Available",
          images: ["https://picsum.photos/seed/rangerover/800/600"],
          warranty: { type: "Third Party", duration_months: 12 }
        },
        {
          brand: "Toyota",
          model: "Land Cruiser",
          year: 2024,
          category: "Family",
          price_start: 295000,
          engine: { type: "V6 Twin Turbo", horsepower: 409, drive: "4WD" },
          features: ["Crawl Control", "Cool Box", "Rear Entertainment"],
          status: "Available",
          images: ["https://picsum.photos/seed/toyota/800/600"],
          warranty: { type: "Agency", duration_months: 60 }
        },
        {
          brand: "BMW",
          model: "M4",
          year: 2023,
          category: "Sport",
          price_start: 450000,
          engine: { type: "Inline-6 TwinPower", horsepower: 503, drive: "RWD" },
          features: ["Carbon Fiber Roof", "M Drift Analyzer", "Track Mode"],
          status: "Available",
          images: ["https://picsum.photos/seed/bmwm4/800/600"],
          warranty: { type: "Agency", duration_months: 36 }
        },
        {
          brand: "Mercedes",
          model: "S-Class",
          year: 2023,
          category: "Sedan",
          price_start: 580000,
          engine: { type: "V8 Biturbo", horsepower: 496, drive: "AWD" },
          features: ["Executive Rear Seats", "Burmester 4D Sound", "Digital Light"],
          status: "Available",
          images: ["https://picsum.photos/seed/mercedess/800/600"],
          warranty: { type: "Agency", duration_months: 24 }
        }
      ];

      for (const car of initialCars) {
        await addDoc(collection(db, CARS_COLLECTION), car);
      }
    }
  } catch (error) {
    console.warn("Seeding skipped or failed (likely due to permissions):", error);
  }
};
