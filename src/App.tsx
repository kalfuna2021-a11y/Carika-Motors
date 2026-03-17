/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  Car as CarIcon, 
  MessageSquare, 
  Phone, 
  Info, 
  ChevronRight, 
  Search, 
  Calendar, 
  Clock, 
  MapPin, 
  ShieldCheck, 
  Wrench,
  Send,
  X,
  Menu,
  ArrowLeft,
  DollarSign,
  Cpu,
  Volume2,
  VolumeX,
  Camera,
  Upload,
  Loader2,
  Mic,
  Paperclip,
  Settings,
  Plus,
  Trash2,
  Edit,
  Save,
  Calculator
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Car, Message, Booking } from './types';
import { getCars, getCarById, createBooking, seedInitialData, uploadCarImage, updateCar, addCar, deleteCar } from './services/carService';
import { getSaeedResponse } from './services/saeedService';
import { generateCarVideo, getOperationStatus, fetchVideoBlob } from './services/videoService';
import { translations, Language } from './translations';

type Page = 'home' | 'cars' | 'details' | 'chat' | 'after-sales' | 'contact' | 'admin';

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [splashStep, setSplashStep] = useState(0);
  const [currentPage, setCurrentPage] = useState<Page>('home');
  const [lang, setLang] = useState<Language>('ar');
  const [selectedCarId, setSelectedCarId] = useState<string | null>(null);
  const [cars, setCars] = useState<Car[]>([]);
  const [loading, setLoading] = useState(true);
  const [messages, setMessages] = useState<Message[]>([
    { role: 'model', text: translations[lang].saeedIntro }
  ]);
  const [inputText, setInputText] = useState('');
  const [isTtsEnabled, setIsTtsEnabled] = useState(false);
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [editingCar, setEditingCar] = useState<Partial<Car> | null>(null);
  const [carToDelete, setCarToDelete] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [isVideoGenerating, setIsVideoGenerating] = useState(false);
  const [videoProgressMessage, setVideoProgressMessage] = useState('');
  const [selectedBrand, setSelectedBrand] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [loanAmount, setLoanAmount] = useState<number>(100000);
  const [interestRate, setInterestRate] = useState<number>(3.5);
  const [loanDuration, setLoanDuration] = useState<number>(60);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatFileInputRef = useRef<HTMLInputElement>(null);
  const adminFileInputRef = useRef<HTMLInputElement>(null);

  const t = translations[lang];
  const isRtl = lang === 'ar';

  const speak = (text: string) => {
    if (!isTtsEnabled) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang === 'ar' ? 'ar-SA' : 'en-US';
    window.speechSynthesis.speak(utterance);
  };

  useEffect(() => {
    const init = async () => {
      try {
        await seedInitialData();
        const data = await getCars();
        setCars(data);
      } catch (error) {
        console.error("Error initializing app:", error);
      } finally {
        setLoading(false);
      }
    };
    init();
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const toggleListening = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
      alert(t.speechNotSupported);
      return;
    }

    if (isListening) {
      setIsListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = lang === 'ar' ? 'ar-SA' : 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setInputText(prev => prev + (prev ? ' ' : '') + transcript);
      setIsListening(false);
    };

    recognition.onerror = (event: any) => {
      console.error("Speech recognition error:", event.error);
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognition.start();
  };

  const handleSendMessage = async (text: string = inputText) => {
    if (!text.trim()) return;
    
    const newMessages: Message[] = [...messages, { role: 'user', text }];
    setMessages(newMessages);
    setInputText('');
    setIsChatLoading(true);

    try {
      const response = await getSaeedResponse(newMessages, cars, lang);
      
      if (response.functionCalls) {
        for (const call of response.functionCalls) {
          if (call.name === 'bookViewing') {
            const args = call.args as any;
            await createBooking({
              customer_name: args.customer_name,
              phone: args.phone,
              car_id: args.car_id,
              date: args.date
            });
            
            const car = cars.find(c => c.id === args.car_id);
            const carName = car ? `${car.brand} ${car.model}` : args.car_id;
            
            const confirmationText = lang === 'ar' 
              ? `✅ تم تأكيد حجز موعد لمعاينة سيارة ${carName} بنجاح!
            
تفاصيل الحجز:
👤 الاسم: ${args.customer_name}
📞 الهاتف: ${args.phone}
📅 الموعد: ${args.date}

شكراً لاختياركم معرض كاريكا للسيارات. نحن بانتظاركم!`
              : `✅ Viewing appointment for ${carName} confirmed successfully!

Booking Details:
👤 Name: ${args.customer_name}
📞 Phone: ${args.phone}
📅 Date: ${args.date}

Thank you for choosing Karika Car Showroom. We look forward to seeing you!`;
            
            setMessages(prev => [...prev, { role: 'model', text: confirmationText }]);
            speak(confirmationText);
          }
        }
      } else {
        const text = response.text || "عذراً، واجهت مشكلة في الرد. كيف يمكنني مساعدتك؟";
        setMessages([...newMessages, { role: 'model', text }]);
        speak(text);
      }
    } catch (error) {
      console.error("Chat error:", error);
      setMessages([...newMessages, { role: 'model', text: t.errorSaeed }]);
    } finally {
      setIsChatLoading(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedCarId) return;

    setIsUploading(true);
    try {
      const imageUrl = await uploadCarImage(selectedCarId, file);
      await updateCar(selectedCarId, { images: [imageUrl] });
      
      // Update local state
      const updatedCars = cars.map(c => 
        c.id === selectedCarId ? { ...c, images: [imageUrl] } : c
      );
      setCars(updatedCars);
      alert(t.uploadSuccess);
    } catch (error) {
      console.error("Upload error:", error);
      alert(t.uploadFailed);
    } finally {
      setIsUploading(false);
    }
  };

  const handleAdminImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingCar) return;

    setIsUploading(true);
    try {
      const tempId = editingCar.id || 'new';
      const imageUrl = await uploadCarImage(tempId, file);
      setEditingCar({
        ...editingCar,
        images: [imageUrl, ...(editingCar.images || [])]
      });
      alert(t.uploadSuccess);
    } catch (error) {
      console.error("Admin upload error:", error);
      alert(t.uploadFailed);
    } finally {
      setIsUploading(false);
      if (adminFileInputRef.current) adminFileInputRef.current.value = '';
    }
  };

  const handleChatImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsChatLoading(true);
    try {
      const imageUrl = await uploadCarImage('chat', file);
      const analysisText = (translations[lang] as any).imageAnalysis || (lang === 'ar' ? 'لقد قمت بتحميل صورة للمعاينة. هل يمكنك تحليلها؟' : 'I have uploaded an image for preview. Can you analyze it?');
      
      const userMessage: Message = { 
        role: 'user', 
        text: analysisText,
        image: imageUrl 
      };
      
      const newMessages = [...messages, userMessage];
      setMessages(newMessages);
      
      const response = await getSaeedResponse(newMessages, cars, lang);
      
      if (response.functionCalls) {
        for (const call of response.functionCalls) {
          if (call.name === 'bookViewing') {
            const args = call.args as any;
            await createBooking({
              customer_name: args.customer_name,
              phone: args.phone,
              car_id: args.car_id,
              date: args.date
            });
            
            const car = cars.find(c => c.id === args.car_id);
            const carName = car ? `${car.brand} ${car.model}` : args.car_id;
            
            const confirmationText = lang === 'ar' 
              ? `✅ تم تأكيد حجز موعد لمعاينة سيارة ${carName} بنجاح!\n\nتفاصيل الحجز:\n👤 الاسم: ${args.customer_name}\n📞 الهاتف: ${args.phone}\n📅 الموعد: ${args.date}\n\nشكراً لاختياركم معرض كاريكا للسيارات. نحن بانتظاركم!`
              : `✅ Viewing appointment for ${carName} confirmed successfully!\n\nBooking Details:\n👤 Name: ${args.customer_name}\n📞 Phone: ${args.phone}\n📅 Date: ${args.date}\n\nThank you for choosing Karika Car Showroom. We look forward to seeing you!`;
            
            setMessages(prev => [...prev, { role: 'model', text: confirmationText }]);
            if (isTtsEnabled) speak(confirmationText);
          }
        }
      } else {
        const text = response.text || t.errorResponse;
        setMessages(prev => [...prev, { role: 'model', text }]);
        if (isTtsEnabled) speak(text);
      }
    } catch (error) {
      console.error("Chat upload error:", error);
      alert(t.uploadFailed);
    } finally {
      setIsChatLoading(false);
      if (chatFileInputRef.current) chatFileInputRef.current.value = '';
    }
  };

  const navigateToDetails = (id: string) => {
    setSelectedCarId(id);
    setVideoUrl(null);
    setCurrentPage('details');
  };

  const renderSplash = () => {
    const splashScreens = [
      {
        title: lang === 'ar' ? "معرض كاريكا للسيارات دبي" : "Karika Motors Dubai",
        description: lang === 'ar' ? "وجهتك الأولى لأفخم وأفضل السيارات في المنطقة" : "Your premier destination for the finest cars in the region",
        icon: CarIcon,
        color: "bg-emerald-600",
        image: "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&q=80&w=1000"
      },
      {
        title: lang === 'ar' ? "تصفح واكتشف" : "Browse & Discover",
        description: lang === 'ar' ? "مجموعة واسعة من السيارات الجديدة والمستعملة بانتظارك" : "A wide range of new and pre-owned cars awaits you",
        icon: Search,
        color: "bg-blue-600",
        image: "https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&q=80&w=1000"
      },
      {
        title: lang === 'ar' ? "سعيد في خدمتك" : "Saeed at Your Service",
        description: lang === 'ar' ? "مساعدك الذكي المدعوم بالذكاء الاصطناعي لاختيار سيارتك المثالية" : "Your AI-powered smart assistant to help you choose your perfect car",
        icon: Cpu,
        color: "bg-purple-600",
        image: "https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&q=80&w=1000"
      },
      {
        title: lang === 'ar' ? "تجربة سلسة" : "Seamless Experience",
        description: lang === 'ar' ? "من المعاينة إلى الشراء وخدمات ما بعد البيع، نحن معك دائماً" : "From viewing to purchase and after-sales, we are always with you",
        icon: ShieldCheck,
        color: "bg-amber-600",
        image: "https://images.unsplash.com/photo-1562141989-c5c79ac8f576?auto=format&fit=crop&q=80&w=1000"
      }
    ];

    const currentSplash = splashScreens[splashStep];
    return (
      <motion.div 
        key={splashStep}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="relative h-screen w-full flex flex-col overflow-hidden bg-slate-900"
      >
        <div className="absolute inset-0">
          <img 
            src={currentSplash.image} 
            alt="Splash" 
            className="w-full h-full object-cover opacity-40"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/40 to-transparent" />
        </div>

        <div className="relative z-10 flex-1 flex flex-col items-center justify-end px-8 pb-20 text-center space-y-8">
          <motion.div 
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.2 }}
            className={`w-20 h-20 ${currentSplash.color} rounded-3xl flex items-center justify-center shadow-2xl`}
          >
            <currentSplash.icon className="w-10 h-10 text-white" />
          </motion.div>

          <div className="space-y-4">
            <motion.h2 
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.3 }}
              className="text-4xl font-bold text-white tracking-tight"
            >
              {currentSplash.title}
            </motion.h2>
            <motion.p 
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.4 }}
              className="text-lg text-slate-300 max-w-xs mx-auto"
            >
              {currentSplash.description}
            </motion.p>
          </div>

          <div className="flex gap-2">
            {splashScreens.map((_, idx) => (
              <div 
                key={idx}
                className={`h-1.5 rounded-full transition-all duration-300 ${idx === splashStep ? 'w-8 bg-white' : 'w-2 bg-white/30'}`}
              />
            ))}
          </div>

          <motion.button
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.5 }}
            onClick={() => {
              if (splashStep < splashScreens.length - 1) {
                setSplashStep(splashStep + 1);
              } else {
                setShowSplash(false);
              }
            }}
            className="w-full max-w-xs bg-white text-slate-900 py-4 rounded-2xl font-bold text-lg shadow-xl hover:bg-slate-100 transition-all"
          >
            {splashStep === splashScreens.length - 1 ? (lang === 'ar' ? "ابدأ الآن" : "Get Started") : (lang === 'ar' ? "التالي" : "Next")}
          </motion.button>
        </div>
      </motion.div>
    );
  };

  const renderHome = () => (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center text-center px-6 py-12 space-y-8"
    >
      <div className="absolute top-6 left-6">
        <button 
          onClick={() => setCurrentPage('admin')}
          className="p-3 bg-slate-100 text-slate-600 rounded-2xl hover:bg-emerald-50 hover:text-emerald-600 transition-all"
        >
          <Settings className="w-6 h-6" />
        </button>
      </div>
      <div className="space-y-4 flex flex-col items-center">
        <div className="w-20 h-20 bg-emerald-600 rounded-full flex items-center justify-center shadow-lg shadow-emerald-200">
          <CarIcon className="w-10 h-10 text-white" />
        </div>
      </div>
      <div className="space-y-4">
        <h1 className="text-4xl font-bold text-slate-900 tracking-tight">{t.appName}</h1>
        <p className="text-lg text-slate-600 max-w-md mx-auto">{lang === 'ar' ? "اختر سيارتك المفضلة ودع سعيد يساعدك في اتخاذ القرار الأمثل" : "Choose your favorite car and let Saeed help you make the perfect decision"}</p>
      </div>
      
      <button 
        onClick={() => setCurrentPage('chat')}
        className="w-full max-w-xs bg-emerald-600 text-white py-4 rounded-2xl font-semibold text-lg shadow-xl shadow-emerald-100 hover:bg-emerald-700 transition-all flex items-center justify-center gap-3"
      >
        <MessageSquare className="w-6 h-6" />
        {t.chat}
      </button>

      <div className="grid grid-cols-2 gap-4 w-full max-w-md">
        {[
          { icon: CarIcon, label: t.cars, page: 'cars' as Page },
          { icon: DollarSign, label: lang === 'ar' ? 'العروض' : 'Offers', page: 'cars' as Page },
          { icon: Calendar, label: lang === 'ar' ? 'التمويل' : 'Finance', page: 'after-sales' as Page },
          { icon: Phone, label: t.contact, page: 'contact' as Page },
        ].map((item, idx) => (
          <button 
            key={idx}
            onClick={() => setCurrentPage(item.page)}
            className="flex flex-col items-center justify-center p-6 bg-white border border-slate-100 rounded-2xl shadow-sm hover:shadow-md transition-all space-y-2"
          >
            <item.icon className="w-8 h-8 text-emerald-600" />
            <span className="font-medium text-slate-700">{item.label}</span>
          </button>
        ))}
      </div>
    </motion.div>
  );

  const renderCars = () => {
    const brands = ['Mercedes', 'BMW', 'Toyota', 'Range Rover'];
    const categories = [
      { id: 'Luxury', label: t.luxury },
      { id: 'Family', label: t.family },
      { id: 'Sport', label: t.sport },
      { id: 'SUV', label: t.suv },
      { id: 'Sedan', label: t.sedan }
    ];

    const filteredCars = cars.filter(car => {
      const brandMatch = !selectedBrand || car.brand.toLowerCase() === selectedBrand.toLowerCase();
      const categoryMatch = !selectedCategory || car.category.toLowerCase() === selectedCategory.toLowerCase();
      return brandMatch && categoryMatch;
    });

    return (
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="px-6 py-8 space-y-6"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-slate-900">{t.cars}</h2>
          <div className="p-2 bg-slate-100 rounded-lg">
            <Search className="w-5 h-5 text-slate-500" />
          </div>
        </div>

        <div className="space-y-4">
          {/* Category Filter */}
          <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
            <button
              onClick={() => setSelectedCategory(null)}
              className={`px-6 py-2 rounded-full whitespace-nowrap font-medium transition-all ${!selectedCategory ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'}`}
            >
              {t.all}
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-6 py-2 rounded-full whitespace-nowrap font-medium transition-all ${selectedCategory === cat.id ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'}`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Brand Filter */}
          <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
            <button
              onClick={() => setSelectedBrand(null)}
              className={`px-4 py-2 rounded-xl whitespace-nowrap text-sm font-bold transition-all border ${!selectedBrand ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200'}`}
            >
              {t.all}
            </button>
            {brands.map((brand) => (
              <button
                key={brand}
                onClick={() => setSelectedBrand(brand)}
                className={`px-4 py-2 rounded-xl whitespace-nowrap text-sm font-bold transition-all border ${selectedBrand === brand ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200'}`}
              >
                {brand}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-6">
          {filteredCars.map((car) => (
          <motion.div 
            key={car.id}
            whileHover={{ scale: 1.02 }}
            className="bg-white rounded-3xl overflow-hidden shadow-sm border border-slate-100"
          >
            <img 
              src={car.images[0]} 
              alt={car.model} 
              className="w-full h-48 object-cover"
              referrerPolicy="no-referrer"
            />
            <div className="p-6 space-y-4">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="text-xl font-bold text-slate-900">{car.brand} {car.model}</h3>
                  <p className="text-slate-500">{car.year} | {car.category}</p>
                </div>
                <span className="bg-emerald-50 text-emerald-700 px-3 py-1 rounded-lg text-sm font-bold">
                  {car.price_start.toLocaleString()} {t.currency}
                </span>
              </div>
              
              <div className="flex gap-2">
                <button 
                  onClick={() => navigateToDetails(car.id)}
                  className="flex-1 bg-slate-900 text-white py-3 rounded-xl font-medium"
                >
                  {t.viewDetails}
                </button>
                <button 
                  onClick={() => {
                    const msg = lang === 'ar' ? `أريد أن أسأل عن ${car.brand} ${car.model}` : `I want to ask about ${car.brand} ${car.model}`;
                    setMessages([...messages, { role: 'user', text: msg }]);
                    setCurrentPage('chat');
                    handleSendMessage(msg);
                  }}
                  className="px-4 bg-emerald-50 text-emerald-600 rounded-xl"
                >
                  <MessageSquare className="w-5 h-5" />
                </button>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </motion.div>
    );
  };

  const handleGenerateVideo = async (car: Car) => {
    const hasKey = await (window as any).aistudio?.hasSelectedApiKey();
    if (!hasKey) {
      await (window as any).aistudio?.openSelectKey();
      // Guidelines say proceed after triggering openSelectKey
    }

    setIsVideoGenerating(true);
    setVideoUrl(null);
    
    let messageIdx = 0;
    const messageInterval = setInterval(() => {
      setVideoProgressMessage(t.reassuringMessages[messageIdx % t.reassuringMessages.length]);
      messageIdx++;
    }, 5000);

    try {
      const prompt = `A cinematic 16:9 720p video of a ${car.brand} ${car.model} ${car.year} in a luxury showroom. Show a smooth walk-around of the car, highlighting its ${car.category} design and ${car.features.slice(0, 2).join(', ')} features. High quality, realistic lighting.`;
      
      let operation = await generateCarVideo(prompt);
      
      while (!operation.done) {
        await new Promise(resolve => setTimeout(resolve, 10000));
        operation = await getOperationStatus(operation);
      }

      const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
      if (downloadLink) {
        const blob = await fetchVideoBlob(downloadLink);
        const url = URL.createObjectURL(blob);
        setVideoUrl(url);
      }
    } catch (error: any) {
      console.error("Video generation error:", error);
      if (error.message?.includes("Requested entity was not found")) {
        await (window as any).aistudio?.openSelectKey();
      }
      alert(t.videoError);
    } finally {
      clearInterval(messageInterval);
      setIsVideoGenerating(false);
    }
  };

  const renderDetails = () => {
    const car = cars.find(c => c.id === selectedCarId);
    if (!car) return null;

    return (
      <motion.div 
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        className="pb-24"
      >
        <div className="relative h-80 bg-slate-800">
          {videoUrl ? (
            <video 
              src={videoUrl} 
              controls 
              autoPlay 
              className="w-full h-full object-cover"
            />
          ) : (
            <img 
              src={car.images[0]} 
              alt={car.model} 
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          )}

          {isVideoGenerating && (
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center text-white p-6 text-center">
              <Loader2 className="w-12 h-12 animate-spin text-emerald-400 mb-4" />
              <p className="font-bold text-lg mb-2">{t.generatingVideo}</p>
              <p className="text-sm text-slate-300 animate-pulse">{videoProgressMessage}</p>
            </div>
          )}
          <div className="absolute top-6 right-6 flex gap-2">
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleImageUpload} 
              className="hidden" 
              accept="image/*"
            />
            <button 
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="p-3 bg-white/80 backdrop-blur-md rounded-full shadow-lg text-emerald-600 hover:bg-white transition-all disabled:opacity-50"
            >
              {isUploading ? <Loader2 className="w-6 h-6 animate-spin" /> : <Camera className="w-6 h-6" />}
            </button>
          </div>
          <button 
            onClick={() => setCurrentPage('cars')}
            className="absolute top-6 left-6 p-3 bg-white/80 backdrop-blur-md rounded-full shadow-lg"
          >
            <ArrowLeft className="w-6 h-6 text-slate-900" />
          </button>
        </div>

        <div className="px-6 -mt-8 relative z-10">
          <div className="bg-white rounded-t-[40px] p-8 space-y-8 shadow-2xl">
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <h2 className="text-3xl font-bold text-slate-900">{car.brand} {car.model}</h2>
                <span className="text-emerald-600 font-bold text-xl">{car.price_start.toLocaleString()} {t.currency}</span>
              </div>
              <p className="text-slate-500 text-lg">{car.year} • {car.category}</p>
            </div>

            <div className="grid grid-cols-3 gap-4">
              {[
                { icon: Cpu, label: car.engine.type, sub: t.engine },
                { icon: ShieldCheck, label: `${car.engine.horsepower} ${t.horsepower}`, sub: lang === 'ar' ? 'القوة' : 'Power' },
                { icon: Wrench, label: car.engine.drive, sub: t.drive },
              ].map((item, idx) => (
                <div key={idx} className="bg-slate-50 p-4 rounded-2xl text-center space-y-1">
                  <item.icon className="w-6 h-6 text-emerald-600 mx-auto" />
                  <p className="font-bold text-slate-900 text-sm">{item.label}</p>
                  <p className="text-xs text-slate-500">{item.sub}</p>
                </div>
              ))}
            </div>

            <div className="space-y-4">
              <h3 className="text-xl font-bold text-slate-900">{t.features}</h3>
              <div className="flex flex-wrap gap-2">
                {car.features.map((f, idx) => (
                  <span key={idx} className="bg-slate-100 text-slate-700 px-4 py-2 rounded-xl text-sm font-medium">
                    {f}
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-xl font-bold text-slate-900">{t.warranty}</h3>
              <div className="bg-emerald-50 p-4 rounded-2xl flex items-center gap-4">
                <ShieldCheck className="w-8 h-8 text-emerald-600" />
                <div>
                  <p className="font-bold text-emerald-900">{car.warranty.type === 'Agency' ? t.agency : t.thirdParty}</p>
                  <p className="text-emerald-700 text-sm">{car.warranty.duration_months} {t.months}</p>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <button 
                onClick={() => handleGenerateVideo(car)}
                disabled={isVideoGenerating}
                className="w-full bg-slate-900 text-white py-4 rounded-2xl font-bold text-lg flex items-center justify-center gap-3 disabled:opacity-50"
              >
                <Camera className="w-6 h-6" />
                {t.generateVideo}
              </button>

              <button 
                onClick={() => {
                  const msg = lang === 'ar' 
                    ? `أخبرني المزيد عن ${car.brand} ${car.model} ${car.year}. ما هي أهم مميزاتها؟` 
                    : `Tell me more about the ${car.brand} ${car.model} ${car.year}. What are its key features?`;
                  setMessages([...messages, { role: 'user', text: msg }]);
                  setCurrentPage('chat');
                  handleSendMessage(msg);
                }}
                className="w-full bg-emerald-600 text-white py-5 rounded-2xl font-bold text-lg shadow-xl shadow-emerald-100 hover:bg-emerald-700 transition-colors flex items-center justify-center gap-3"
              >
                <MessageSquare className="w-6 h-6" />
                {t.askSaeed}
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    );
  };

  const renderChat = () => (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="flex flex-col h-[calc(100vh-80px)]"
    >
      <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-emerald-600 rounded-full flex items-center justify-center">
            <Cpu className="w-6 h-6 text-white" />
          </div>
          <div>
            <h2 className="font-bold text-slate-900">{lang === 'ar' ? 'سعيد' : 'Saeed'}</h2>
            <p className="text-xs text-emerald-600">{lang === 'ar' ? 'متصل الآن' : 'Online'}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button 
            onClick={() => {
              setIsTtsEnabled(!isTtsEnabled);
              if (!isTtsEnabled) speak(lang === 'ar' ? "تم تفعيل قراءة الردود" : "Text to speech enabled");
              else window.speechSynthesis.cancel();
            }}
            className={`p-2 rounded-lg transition-all ${isTtsEnabled ? 'bg-emerald-50 text-emerald-600' : 'text-slate-400'}`}
          >
            {isTtsEnabled ? <Volume2 className="w-6 h-6" /> : <VolumeX className="w-6 h-6" />}
          </button>
          <button 
            onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
            className="p-2 text-slate-400 hover:text-emerald-600 transition-all font-bold text-sm"
          >
            {lang === 'ar' ? 'EN' : 'AR'}
          </button>
          <button onClick={() => setCurrentPage('home')} className="p-2 text-slate-400">
            <X className="w-6 h-6" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-50">
        {messages.map((msg, idx) => (
          <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-start' : 'justify-end'}`}>
            <div className={`max-w-[80%] p-4 rounded-2xl shadow-sm ${
              msg.role === 'user' 
                ? 'bg-emerald-600 text-white rounded-bl-none' 
                : 'bg-white text-slate-800 rounded-br-none'
            }`}>
              {msg.image && (
                <img 
                  src={msg.image} 
                  alt="Uploaded" 
                  className="w-full h-auto rounded-xl mb-2 border border-white/20" 
                  referrerPolicy="no-referrer"
                />
              )}
              {msg.text}
              {msg.role === 'model' && (
                <button 
                  onClick={() => speak(msg.text)}
                  className={`mt-2 p-1 rounded-lg transition-all hover:bg-slate-100 ${isRtl ? 'mr-auto' : 'ml-auto'} block`}
                >
                  <Volume2 className="w-4 h-4 text-slate-400" />
                </button>
              )}
            </div>
          </div>
        ))}
        {isChatLoading && (
          <div className="flex justify-end">
            <div className="bg-white p-4 rounded-2xl shadow-sm rounded-br-none flex gap-1">
              <div className="w-2 h-2 bg-slate-300 rounded-full animate-bounce" />
              <div className="w-2 h-2 bg-slate-300 rounded-full animate-bounce delay-75" />
              <div className="w-2 h-2 bg-slate-300 rounded-full animate-bounce delay-150" />
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      <div className="p-6 bg-white border-t border-slate-100">
        <div className="flex gap-3 mb-4 items-center">
          <div className="flex gap-1">
            <input 
              type="file" 
              ref={chatFileInputRef} 
              onChange={handleChatImageUpload} 
              className="hidden" 
              accept="image/*"
            />
            <button 
              onClick={() => chatFileInputRef.current?.click()}
              className="p-3 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-xl transition-all"
            >
              <Paperclip className="w-6 h-6" />
            </button>
            <button 
              onClick={toggleListening}
              className={`p-3 rounded-xl transition-all ${isListening ? 'bg-red-50 text-red-600 animate-pulse' : 'text-slate-400 hover:text-emerald-600 hover:bg-emerald-50'}`}
            >
              <Mic className="w-6 h-6" />
            </button>
          </div>
          <input 
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
            placeholder={t.chatPlaceholder}
            className="flex-1 bg-slate-100 border-none rounded-2xl px-6 py-4 focus:ring-2 focus:ring-emerald-500 outline-none"
          />
          <button 
            onClick={() => handleSendMessage()}
            className="p-4 bg-emerald-600 text-white rounded-2xl shadow-lg shadow-emerald-100"
          >
            <Send className="w-6 h-6" />
          </button>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
          {[
            lang === 'ar' ? 'أريد سيارة عائلية' : 'I want a family car', 
            lang === 'ar' ? 'ما هي أرخص سيارة؟' : 'What is the cheapest car?', 
            lang === 'ar' ? 'أريد حجز موعد' : 'I want to book a viewing', 
            lang === 'ar' ? 'موقع المعرض' : 'Showroom location',
            lang === 'ar' ? 'ساعات العمل' : 'Working hours'
          ].map((opt, idx) => (
            <button 
              key={idx}
              onClick={() => handleSendMessage(opt)}
              className="px-4 py-2 bg-slate-100 text-slate-600 rounded-full text-sm font-medium whitespace-nowrap hover:bg-emerald-50 hover:text-emerald-600 transition-all"
            >
              {opt}
            </button>
          ))}
        </div>
      </div>
    </motion.div>
  );

  const renderAdmin = () => (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="p-6 space-y-8"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-slate-900">{t.admin}</h2>
        <button 
          onClick={() => setEditingCar({
            brand: '',
            model: '',
            year: new Date().getFullYear(),
            category: 'Luxury',
            price_start: 0,
            status: 'Available',
            images: [],
            engine: { type: '', horsepower: 0, drive: '' },
            features: [],
            warranty: { type: 'Agency', duration_months: 12 }
          })}
          className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-xl font-bold shadow-lg shadow-emerald-100"
        >
          <Plus className="w-5 h-5" />
          {t.addCar}
        </button>
      </div>

      {editingCar && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex items-center justify-center p-6">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white w-full max-w-lg rounded-3xl p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex justify-between items-center">
              <h3 className="text-xl font-bold">{editingCar.id ? t.edit : t.addCar}</h3>
              <button onClick={() => setEditingCar(null)}><X className="w-6 h-6" /></button>
            </div>
            
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 px-1">{t.brand}</label>
                <input 
                  placeholder={t.brand}
                  className="w-full p-4 bg-slate-100 rounded-2xl border-none text-sm"
                  value={editingCar.brand}
                  onChange={e => setEditingCar({...editingCar, brand: e.target.value})}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 px-1">{t.model}</label>
                <input 
                  placeholder={t.model}
                  className="w-full p-4 bg-slate-100 rounded-2xl border-none text-sm"
                  value={editingCar.model}
                  onChange={e => setEditingCar({...editingCar, model: e.target.value})}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 px-1">{t.year}</label>
                <input 
                  type="number"
                  placeholder={t.year}
                  className="w-full p-4 bg-slate-100 rounded-2xl border-none text-sm"
                  value={editingCar.year}
                  onChange={e => setEditingCar({...editingCar, year: Number(e.target.value)})}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 px-1">{t.price}</label>
                <input 
                  type="number"
                  placeholder={t.price}
                  className="w-full p-4 bg-slate-100 rounded-2xl border-none text-sm"
                  value={editingCar.price_start}
                  onChange={e => setEditingCar({...editingCar, price_start: Number(e.target.value)})}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 px-1">{t.category}</label>
                <select 
                  className="w-full p-4 bg-slate-100 rounded-2xl border-none text-sm"
                  value={editingCar.category}
                  onChange={e => setEditingCar({...editingCar, category: e.target.value})}
                >
                  <option value="Luxury">{t.luxury}</option>
                  <option value="Family">{t.family}</option>
                  <option value="Sport">{t.sport}</option>
                  <option value="SUV">{t.suv}</option>
                  <option value="Sedan">{t.sedan}</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 px-1">{t.status}</label>
                <select 
                  className="w-full p-4 bg-slate-100 rounded-2xl border-none text-sm"
                  value={editingCar.status}
                  onChange={e => setEditingCar({...editingCar, status: e.target.value as any})}
                >
                  <option value="Available">{t.available}</option>
                  <option value="Reserved">{t.reserved}</option>
                  <option value="Sold">{t.sold}</option>
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 px-1">{t.engine}</label>
              <div className="grid grid-cols-3 gap-2">
                <input 
                  placeholder="Type"
                  className="p-3 bg-slate-100 rounded-xl border-none text-xs"
                  value={editingCar.engine?.type}
                  onChange={e => setEditingCar({...editingCar, engine: {...editingCar.engine!, type: e.target.value}})}
                />
                <input 
                  type="number"
                  placeholder="HP"
                  className="p-3 bg-slate-100 rounded-xl border-none text-xs"
                  value={editingCar.engine?.horsepower}
                  onChange={e => setEditingCar({...editingCar, engine: {...editingCar.engine!, horsepower: Number(e.target.value)}})}
                />
                <input 
                  placeholder="Drive"
                  className="p-3 bg-slate-100 rounded-xl border-none text-xs"
                  value={editingCar.engine?.drive}
                  onChange={e => setEditingCar({...editingCar, engine: {...editingCar.engine!, drive: e.target.value}})}
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 px-1">{t.image}</label>
              <div className="flex gap-2 overflow-x-auto pb-2">
                {editingCar.images?.map((img, idx) => (
                  <div key={idx} className="relative flex-shrink-0">
                    <img src={img} className="w-20 h-20 rounded-xl object-cover" referrerPolicy="no-referrer" />
                    <button 
                      onClick={() => setEditingCar({...editingCar, images: editingCar.images?.filter((_, i) => i !== idx)})}
                      className="absolute -top-1 -right-1 bg-red-500 text-white p-1 rounded-full"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
                <button 
                  onClick={() => adminFileInputRef.current?.click()}
                  className="w-20 h-20 bg-slate-100 rounded-xl flex flex-col items-center justify-center text-slate-400 border-2 border-dashed border-slate-200"
                >
                  {isUploading ? <Loader2 className="w-6 h-6 animate-spin" /> : <Plus className="w-6 h-6" />}
                  <span className="text-[10px] font-bold mt-1">{t.upload}</span>
                </button>
                <input 
                  type="file"
                  ref={adminFileInputRef}
                  className="hidden"
                  accept="image/*"
                  onChange={handleAdminImageUpload}
                />
              </div>
            </div>

            <button 
              onClick={async () => {
                if (!editingCar.brand || !editingCar.model) {
                  alert(lang === 'ar' ? "يرجى إدخال الماركة والموديل" : "Please enter brand and model");
                  return;
                }
                try {
                  if (editingCar.id) {
                    await updateCar(editingCar.id, editingCar);
                  } else {
                    await addCar(editingCar as Omit<Car, 'id'>);
                  }
                  const updatedCars = await getCars();
                  setCars(updatedCars);
                  setEditingCar(null);
                } catch (error) {
                  alert(lang === 'ar' ? "حدث خطأ أثناء الحفظ" : "Error saving changes");
                }
              }}
              className="w-full py-4 bg-emerald-600 text-white rounded-2xl font-bold flex items-center justify-center gap-2"
            >
              <Save className="w-5 h-5" />
              {t.save}
            </button>
          </motion.div>
        </div>
      )}

      {carToDelete && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[110] flex items-center justify-center p-6">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white w-full max-w-sm rounded-3xl p-8 space-y-6 text-center shadow-2xl"
          >
            <div className="w-20 h-20 bg-red-50 rounded-full flex items-center justify-center mx-auto">
              <Trash2 className="w-10 h-10 text-red-600" />
            </div>
            <div className="space-y-2">
              <h3 className="text-xl font-bold text-slate-900">{t.confirmDelete}</h3>
              <p className="text-slate-500 text-sm">
                {lang === 'ar' ? 'لا يمكن التراجع عن هذا الإجراء.' : 'This action cannot be undone.'}
              </p>
            </div>
            <div className="flex gap-3">
              <button 
                onClick={() => setCarToDelete(null)}
                className="flex-1 py-4 bg-slate-100 text-slate-600 rounded-2xl font-bold hover:bg-slate-200 transition-all"
              >
                {t.cancel}
              </button>
              <button 
                onClick={async () => {
                  if (carToDelete) {
                    await deleteCar(carToDelete);
                    setCars(await getCars());
                    setCarToDelete(null);
                  }
                }}
                className="flex-1 py-4 bg-red-600 text-white rounded-2xl font-bold shadow-lg shadow-red-100 hover:bg-red-700 transition-all"
              >
                {t.delete}
              </button>
            </div>
          </motion.div>
        </div>
      )}

      <div className="space-y-4">
        {cars.map(car => (
          <div key={car.id} className="bg-white p-4 rounded-3xl border border-slate-100 flex items-center gap-4">
            <img src={car.images[0] || 'https://via.placeholder.com/150'} className="w-16 h-16 rounded-2xl object-cover" referrerPolicy="no-referrer" />
            <div className="flex-1">
              <h4 className="font-bold">{car.brand} {car.model}</h4>
              <p className="text-sm text-slate-500">{car.price_start.toLocaleString()} {t.currency}</p>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                car.status === 'Available' ? 'bg-emerald-50 text-emerald-600' : 
                car.status === 'Sold' ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-600'
              }`}>
                {car.status === 'Available' ? t.available : car.status === 'Sold' ? t.sold : t.reserved}
              </span>
            </div>
            <div className="flex gap-2">
              <button 
                onClick={() => setEditingCar(car)}
                className="p-2 text-blue-600 bg-blue-50 rounded-xl"
              >
                <Edit className="w-5 h-5" />
              </button>
              <button 
                onClick={() => setCarToDelete(car.id)}
                className="p-2 text-red-600 bg-red-50 rounded-xl"
              >
                <Trash2 className="w-5 h-5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </motion.div>
  );

  const renderAfterSales = () => {
    const monthlyPayment = (() => {
      const monthlyRate = (interestRate / 100) / 12;
      if (monthlyRate === 0) return loanAmount / loanDuration;
      const payment = (loanAmount * monthlyRate * Math.pow(1 + monthlyRate, loanDuration)) / (Math.pow(1 + monthlyRate, loanDuration) - 1);
      return isNaN(payment) || !isFinite(payment) ? 0 : payment;
    })();

    return (
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="px-6 py-8 space-y-8"
      >
        <h2 className="text-2xl font-bold text-slate-900">{t.afterSales}</h2>
        
        <div className="space-y-6">
          {/* Financing Calculator */}
          <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 space-y-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-amber-50 rounded-2xl">
                <Calculator className="w-8 h-8 text-amber-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900">{t.financingCalculator}</h3>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-600">{t.loanAmount}</label>
                <div className="relative">
                  <input 
                    type="number"
                    value={loanAmount}
                    onChange={(e) => setLoanAmount(Number(e.target.value))}
                    className="w-full p-4 bg-slate-50 rounded-2xl border-none font-bold text-slate-900"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold">{t.currency}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-600">{t.interestRate}</label>
                  <input 
                    type="number"
                    step="0.1"
                    value={interestRate}
                    onChange={(e) => setInterestRate(Number(e.target.value))}
                    className="w-full p-4 bg-slate-50 rounded-2xl border-none font-bold text-slate-900"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-600">{t.loanDuration}</label>
                  <input 
                    type="number"
                    value={loanDuration}
                    onChange={(e) => setLoanDuration(Number(e.target.value))}
                    className="w-full p-4 bg-slate-50 rounded-2xl border-none font-bold text-slate-900"
                  />
                </div>
              </div>

              <div className="p-6 bg-slate-900 rounded-3xl text-center space-y-1">
                <p className="text-slate-400 text-sm font-medium">{t.monthlyPayment}</p>
                <p className="text-3xl font-bold text-white">
                  {monthlyPayment.toLocaleString(undefined, { maximumFractionDigits: 0 })} {t.currency}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 space-y-4">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-emerald-50 rounded-2xl">
                <ShieldCheck className="w-8 h-8 text-emerald-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900">{t.warranty}</h3>
            </div>
            <p className="text-slate-600">{lang === 'ar' ? 'نقدم ضماناً شاملاً يصل إلى 5 سنوات على السيارات الجديدة وضماناً موثوقاً على السيارات المستعملة.' : 'We offer comprehensive warranty up to 5 years on new cars and reliable warranty on used cars.'}</p>
            <ul className="space-y-2 text-sm text-slate-500">
              <li className="flex items-center gap-2"><ChevronRight className="w-4 h-4 text-emerald-600" /> {t.agency}</li>
              <li className="flex items-center gap-2"><ChevronRight className="w-4 h-4 text-emerald-600" /> {t.thirdParty}</li>
            </ul>
          </div>

          <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 space-y-4">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-blue-50 rounded-2xl">
                <Wrench className="w-8 h-8 text-blue-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900">{lang === 'ar' ? 'الصيانة' : 'Maintenance'}</h3>
            </div>
            <p className="text-slate-600">{lang === 'ar' ? 'مراكز صيانة مجهزة بأحدث التقنيات وفنيين خبراء لضمان أداء سيارتك.' : 'Maintenance centers equipped with the latest technologies and expert technicians to ensure your car performance.'}</p>
            <button className="w-full bg-slate-900 text-white py-4 rounded-2xl font-bold">{lang === 'ar' ? 'طلب موعد صيانة' : 'Request Maintenance Appointment'}</button>
          </div>
        </div>
      </motion.div>
    );
  };

  const renderContact = () => (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="px-6 py-8 space-y-8"
    >
      <h2 className="text-2xl font-bold text-slate-900">{t.contact}</h2>
      
      <div className="space-y-6">
        <a 
          href="tel:+971554741234"
          className="flex items-center gap-4 p-6 bg-white rounded-3xl shadow-sm border border-slate-100 hover:border-emerald-200 transition-all"
        >
          <div className="p-3 bg-emerald-50 rounded-2xl">
            <Phone className="w-6 h-6 text-emerald-600" />
          </div>
          <div>
            <p className="text-xs text-slate-500">{t.phoneLabel}</p>
            <p className="font-bold text-slate-900" dir="ltr">+971 55 474 1234</p>
          </div>
        </a>

        <a 
          href="mailto:namanjabri@gmail.com"
          className="flex items-center gap-4 p-6 bg-white rounded-3xl shadow-sm border border-slate-100 hover:border-blue-200 transition-all"
        >
          <div className="p-3 bg-blue-50 rounded-2xl">
            <Info className="w-6 h-6 text-blue-600" />
          </div>
          <div>
            <p className="text-xs text-slate-500">{t.emailLabel}</p>
            <p className="font-bold text-slate-900">namanjabri@gmail.com</p>
          </div>
        </a>

        <div className="flex items-center gap-4 p-6 bg-white rounded-3xl shadow-sm border border-slate-100">
          <div className="p-3 bg-amber-50 rounded-2xl">
            <Clock className="w-6 h-6 text-amber-600" />
          </div>
          <div>
            <p className="text-xs text-slate-500">{t.workingHours}</p>
            <p className="font-bold text-slate-900" dir="ltr">09:00–13:30 / 14:00–21:00</p>
          </div>
        </div>

        <div className="h-48 bg-slate-200 rounded-3xl flex flex-col items-center justify-center text-slate-500 gap-2">
          <MapPin className="w-12 h-12" />
          <span className="font-medium">{t.location}</span>
        </div>

        <a 
          href="tel:+971554741234"
          className="w-full bg-emerald-600 text-white py-5 rounded-2xl font-bold text-lg flex items-center justify-center gap-3 shadow-xl shadow-emerald-100"
        >
          <Phone className="w-6 h-6" />
          اتصال مباشر
        </a>
      </div>
    </motion.div>
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="w-16 h-16 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className={`min-h-screen bg-slate-50 font-sans ${isRtl ? 'text-right' : 'text-left'}`} dir={isRtl ? 'rtl' : 'ltr'}>
      <div className="max-w-md mx-auto bg-white min-h-screen shadow-2xl relative flex flex-col">
        
        {/* Language Toggle Floating */}
        {!showSplash && (
          <div className={`absolute top-6 ${isRtl ? 'left-6' : 'right-6'} z-[60]`}>
            <button 
              onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
              className="px-3 py-1.5 bg-white/80 backdrop-blur-md border border-slate-200 rounded-full text-xs font-bold text-slate-600 shadow-sm hover:bg-white transition-all"
            >
              {lang === 'ar' ? 'English' : 'العربية'}
            </button>
          </div>
        )}

        <AnimatePresence mode="wait">
          {showSplash ? (
            renderSplash()
          ) : (
            <motion.div 
              key="main-app"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex-1 flex flex-col h-full"
            >
              {/* Main Content Area */}
              <div className="flex-1 overflow-y-auto pb-24">
                {currentPage === 'home' && renderHome()}
                {currentPage === 'cars' && renderCars()}
                {currentPage === 'details' && renderDetails()}
                {currentPage === 'chat' && renderChat()}
                {currentPage === 'admin' && renderAdmin()}
                {currentPage === 'after-sales' && renderAfterSales()}
                {currentPage === 'contact' && renderContact()}
              </div>

              {/* Bottom Navigation */}
              <AnimatePresence>
                {currentPage !== 'chat' && currentPage !== 'details' && (
                  <motion.nav 
                    initial={{ y: 100 }}
                    animate={{ y: 0 }}
                    exit={{ y: 100 }}
                    className="absolute bottom-0 left-0 right-0 bg-white/80 backdrop-blur-xl border-t border-slate-100 px-6 py-4 flex justify-between items-center z-50"
                  >
                    {[
                      { icon: CarIcon, label: t.cars, page: 'cars' as Page },
                      { icon: MessageSquare, label: lang === 'ar' ? 'سعيد' : 'Saeed', page: 'chat' as Page },
                      { icon: ShieldCheck, label: lang === 'ar' ? 'الخدمات' : 'Services', page: 'after-sales' as Page },
                      { icon: Phone, label: lang === 'ar' ? 'اتصل' : 'Call', page: 'contact' as Page },
                      { icon: Menu, label: t.home, page: 'home' as Page },
                    ].map((item, idx) => (
                      <button 
                        key={idx}
                        onClick={() => setCurrentPage(item.page)}
                        className={`flex flex-col items-center gap-1 transition-all ${currentPage === item.page ? 'text-emerald-600' : 'text-slate-400'}`}
                      >
                        <item.icon className={`w-6 h-6 ${currentPage === item.page ? 'scale-110' : ''}`} />
                        <span className="text-[10px] font-bold">{item.label}</span>
                      </button>
                    ))}
                  </motion.nav>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
