document.addEventListener('DOMContentLoaded', () => {
    const menuItemsContainer = document.getElementById('menu-items');
    const searchInput = document.getElementById('search-input');
    const noResultsDiv = document.getElementById('no-results');
    const orderModal = document.getElementById('order-modal');
    const modalContent = document.getElementById('modal-content');
    const modalProductName = document.getElementById('modal-product-name');
    const alertBanner = document.getElementById('alert-banner');
    const orderOptions = document.getElementById('order-options');
    const restrictionMessage = document.getElementById('restriction-message');
    const categoryNav = document.getElementById('category-nav');
    const initialLoader = document.getElementById('initial-loader');
    const categoryScrollContainer = document.getElementById('category-scroll-container');
    
    // ⭐ DINAMIK YUKLASH UCHUN KONSTANTALAR ⭐
    const PRODUCTS_PER_PAGE = 10; 
    let currentPage = 1;         
    let allProducts = [];
    let currentCategory = 'all'; 
    let filteredProducts = [];
    
    // Dinamik yuklash uchun yangi loader va kuzatuvchi elementi
    const scrollLoader = createScrollLoader(); 
    let observer;
    let isFetching = false; 
    
    // ⭐ ANIQ ISH VAQTI SOZLAMALARI ⭐
    const WORK_START = { hour: 8, minute: 0 }; 
    const WORK_END = { hour: 0, minute: 0 };
    const TELEGRAM_USERNAME = "dilshod_sayfiddinov"; 
    const PHONE_NUMBER = "+998901234567"; 

    // PUSH MARKETING SOZLAMALARI
    // 24 soat = 86,400,000 millisekund
    // TEST UCHUN: 10 soniya = 10,000 millisekund
    const RE_ENGAGEMENT_DELAY = 10000; // ⚠️ Haqiqiy marketing uchun 86400000 ga o'zgartiring!
    const LAST_VISIT_KEY = 'last_notification_time';


    // Loader elementini yaratish
    function createScrollLoader() {
        const loaderDiv = document.createElement('div');
        loaderDiv.id = 'scroll-loader';
        loaderDiv.className = 'flex justify-center items-center py-5 hidden col-span-full';
        loaderDiv.innerHTML = '<div class="loader w-10 h-10 border-4 border-t-primary rounded-full animate-spin"></div>'; 
        return loaderDiv;
    }

    // Intersection Observer'ni sozlash
    function setupIntersectionObserver() {
        if (observer) {
            observer.unobserve(scrollLoader);
        }
        
        observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting && !isFetching) {
                    loadMoreProducts();
                }
            });
        }, {
            rootMargin: '100px', 
            threshold: 0.1
        });
        
        observer.observe(scrollLoader);
    }

    // Buyurtma cheklovlarini tekshirish funktsiyasi
    function checkRestrictions() {
        const now = new Date();
        const currentHour = now.getHours();
        const currentMinute = now.getMinutes();
        const currentTimeInMinutes = currentHour * 60 + currentMinute;
        const startTotalMinutes = WORK_START.hour * 60 + WORK_START.minute;
        const endTotalMinutes = WORK_END.hour * 60 + WORK_END.minute;
        let isClosedTime = true;

        if (startTotalMinutes < endTotalMinutes) {
            if (currentTimeInMinutes >= startTotalMinutes && currentTimeInMinutes <= endTotalMinutes) {
                isClosedTime = false;
            }
        } else {
            if (currentTimeInMinutes >= startTotalMinutes || currentTimeInMinutes <= endTotalMinutes) {
                 isClosedTime = false;
            }
        }

        const formattedEndTime = `${String(WORK_END.hour).padStart(2, '0')}:${String(WORK_END.minute).padStart(2, '0')}`;
        const formattedStartTime = `${String(WORK_START.hour).padStart(2, '0')}:${String(WORK_START.minute).padStart(2, '0')}`;
        return { isClosedTime, formattedStartTime, formattedEndTime };
    }

    // Menyuni yuklash
    async function loadMenu() {
        initialLoader.classList.remove('hidden');
        menuItemsContainer.classList.add('hidden');

        try {
            const response = await fetch('data.json');
            await new Promise(resolve => setTimeout(resolve, 500)); 
            allProducts = await response.json();
            
            createCategoryNav();
            filterProductsAndSetup(currentCategory); 
            checkAndDisplayAlert();

            if (!document.getElementById('scroll-loader')) {
                menuItemsContainer.insertAdjacentElement('afterend', scrollLoader);
            }

        } catch (error) {
            console.error('Menyu ma\'lumotlarini yuklashda xato:', error);
            menuItemsContainer.innerHTML = '<p class="text-center text-red-500 text-xl col-span-full">Menyuni yuklashda muammo yuz berdi.</p>';
        } finally {
            initialLoader.classList.add('hidden');
            menuItemsContainer.classList.remove('hidden');
        }
    }
    
    // Ogohlantirish bannerini ko'rsatish
    function checkAndDisplayAlert() {
        const { isClosedTime, formattedStartTime, formattedEndTime } = checkRestrictions();
        let message = '';
        
        if (isClosedTime) {
            message = `⚠️ Buyurtmalar qabuli to'xtatilgan. Ish vaqti: ${formattedStartTime} dan ${formattedEndTime} gacha.`;
        }

        if (message) {
            alertBanner.innerHTML = message;
            alertBanner.classList.remove('hidden');
        } else {
            alertBanner.classList.add('hidden');
        }
    }
    
    // Kategoriya navigatsiyasini yaratish (qolgan funksiyalar o'zgarishsiz)
    function createCategoryNav() {
        categoryNav.innerHTML = '';
        
        const allButton = document.createElement('button');
        allButton.className = 'category-btn bg-secondary text-dark-bg px-4 py-2 rounded-full text-sm transition duration-200 flex-shrink-0 active';
        allButton.setAttribute('data-category', 'all');
        allButton.textContent = 'Barchasi';
        allButton.addEventListener('click', handleCategoryClick);
        categoryNav.appendChild(allButton);

        const categories = [...new Set(allProducts.map(p => p.category.toLowerCase()))];
        
        categories.forEach(category => {
            const formattedCategory = category.charAt(0).toUpperCase() + category.slice(1);
            
            const button = document.createElement('button');
            button.className = 'category-btn bg-gray-700 hover:bg-gray-600 text-white px-4 py-2 rounded-full text-sm transition duration-200 flex-shrink-0';
            button.setAttribute('data-category', category);
            button.textContent = formattedCategory;
            
            button.addEventListener('click', handleCategoryClick);
            categoryNav.appendChild(button);
        });
    }

    function handleCategoryClick(event) {
        const category = event.target.getAttribute('data-category');
        currentCategory = category;
        updateCategoryActiveState();
        filterProductsAndSetup(category, searchInput.value); 
        
        const button = event.target;
        const containerWidth = categoryScrollContainer.offsetWidth;
        const buttonOffset = button.offsetLeft;
        const buttonWidth = button.offsetWidth;
        
        categoryScrollContainer.scroll({
            left: buttonOffset - (containerWidth / 2) + (buttonWidth / 2),
            behavior: 'smooth'
        });
    }

    function updateCategoryActiveState() {
        document.querySelectorAll('.category-btn').forEach(btn => {
            btn.classList.remove('active', 'bg-secondary', 'text-dark-bg', 'transform', 'scale-105');
            btn.classList.add('bg-gray-700', 'hover:bg-gray-600', 'text-white');
            
            if (btn.getAttribute('data-category') === currentCategory) {
                btn.classList.add('active', 'bg-secondary', 'text-dark-bg', 'transform', 'scale-105');
                btn.classList.remove('bg-gray-700', 'hover:bg-gray-600', 'text-white');
            }
        });
    }
    
    // Filterlash va Skroll mantiqini SOZLASh
    function filterProductsAndSetup(category, searchTerm = '') {
        const lowerSearchTerm = searchTerm.toLowerCase();
        
        filteredProducts = allProducts.filter(product => {
            const matchesCategory = (category === 'all' || product.category.toLowerCase() === category);
            const matchesSearch = product.name.toLowerCase().includes(lowerSearchTerm) ||
                                  product.description.toLowerCase().includes(lowerSearchTerm) ||
                                  product.category.toLowerCase().includes(lowerSearchTerm);
            return matchesCategory && matchesSearch;
        });

        currentPage = 1;
        menuItemsContainer.innerHTML = ''; 
        noResultsDiv.classList.add('hidden');
        
        loadMoreProducts(true); 
        
        if (filteredProducts.length > PRODUCTS_PER_PAGE) {
            scrollLoader.classList.remove('hidden'); 
            setupIntersectionObserver();
        } else {
            if (observer) observer.unobserve(scrollLoader);
            scrollLoader.classList.add('hidden');
        }
    }

    // KEYINGI Porsiyani yuklash
    function loadMoreProducts(isInitial = false) {
        if (isFetching && !isInitial) return;
        
        const startIndex = (currentPage - 1) * PRODUCTS_PER_PAGE;
        const endIndex = startIndex + PRODUCTS_PER_PAGE;
        
        const productsToDisplay = filteredProducts.slice(startIndex, endIndex);
        
        if (productsToDisplay.length === 0) {
            scrollLoader.classList.add('hidden');
            if (filteredProducts.length === 0 && !isInitial) {
                 noResultsDiv.classList.remove('hidden'); 
            }
            if (observer) observer.unobserve(scrollLoader);
            return;
        }

        isFetching = true;
        if (!isInitial) {
             scrollLoader.classList.remove('hidden');
        }
        noResultsDiv.classList.add('hidden');

        setTimeout(() => {
            appendProducts(productsToDisplay);
            currentPage++;
            isFetching = false;
            
            if (endIndex >= filteredProducts.length) {
                scrollLoader.classList.add('hidden');
                if (observer) observer.unobserve(scrollLoader);
            } else {
                 scrollLoader.classList.remove('hidden'); 
            }
        }, 300); 
    }
    
    // Mahsulotlarni sahifaga qo'shish
    function appendProducts(products) {
        products.forEach((product) => {
            const card = document.createElement('div');
            const globalIndex = menuItemsContainer.childElementCount; 
            
            card.className = 'product-card bg-white rounded-2xl shadow-xl overflow-hidden cursor-pointer flex flex-col opacity-0 translate-y-4';
            card.onclick = () => openOrderModal(product);

            const priceText = `${(product.price).toLocaleString('uz-UZ').replace(/\s/g, ',')} UZS`;

            card.innerHTML = `
                <div class="h-56 w-full overflow-hidden bg-gray-200">
                    <img src="${product.image}" alt="${product.name}" class="w-full h-full object-cover transition duration-500 hover:scale-[1.05]" style="object-position: center;">
                </div>
                <div class="p-4 flex flex-col flex-grow product-card-body">
                    <h3 class="text-xl font-bold text-gray-800 mb-2">${product.name}</h3>
                    <p class="text-gray-500 text-sm mb-3 flex-grow">${product.description}</p>
                    
                    <div class="mt-auto flex justify-between items-center pt-3 border-t border-gray-100">
                        <span class="text-3xl font-black text-primary mr-2 whitespace-nowrap">${priceText}</span>
                        
                        <button class="bg-primary text-white p-3 rounded-xl shadow-md hover:bg-red-600 transition duration-200 flex-shrink-0">
                            <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                                <path stroke-linecap="round" stroke-linejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                            </svg>
                        </button>
                    </div>
                </div>
            `;
            menuItemsContainer.appendChild(card);
            
            setTimeout(() => {
                card.classList.remove('opacity-0', 'translate-y-4');
                card.classList.add('opacity-100', 'translate-y-0');
            }, (globalIndex) * 50); 
        });
    }

    searchInput.addEventListener('input', (e) => {
        const searchTerm = e.target.value;
        filterProductsAndSetup(currentCategory, searchTerm); 
    });

    // Qolgan modallar va boshqa funksiyalar (o'zgarishsiz)
    function openOrderModal(product) {
        modalProductName.textContent = product.name;
        
        const { isClosedTime, formattedStartTime, formattedEndTime } = checkRestrictions();

        if (isClosedTime) {
            orderOptions.classList.add('hidden');
            restrictionMessage.classList.remove('hidden');
            restrictionMessage.textContent = `Hozirda buyurtmalar qabul qilinmayapti. Ish vaqti ${formattedStartTime} dan ${formattedEndTime} gacha.`;
        } else {
            orderOptions.classList.remove('hidden');
            restrictionMessage.classList.add('hidden');
            
            document.getElementById('phone-order-link').href = `tel:${PHONE_NUMBER}`;
            document.getElementById('telegram-order-link').href = `https://t.me/${TELEGRAM_USERNAME}?text=Salom, men ${product.name} (${product.price.toLocaleString('uz-UZ')} UZS) mahsulotini buyurtma qilmoqchiman.`;
        }

        orderModal.classList.remove('hidden');
        setTimeout(() => {
            modalContent.classList.remove('scale-90', 'opacity-0');
            modalContent.classList.add('scale-100', 'opacity-100');
        }, 10);
    }

    window.closeModal = function() {
        modalContent.classList.remove('scale-100', 'opacity-100');
        modalContent.classList.add('scale-90', 'opacity-0');
        
        setTimeout(() => {
            orderModal.classList.add('hidden');
        }, 300);
    }

    orderModal.addEventListener('click', (e) => {
        if (e.target === orderModal) {
            closeModal();
        }
    });

    // =========================================================
    // ⭐ PUSH NOTIFIKATSIYA MANTIQI (Backend Ishlatmasdan) ⭐
    // =========================================================
    
    // 1. Service Worker ni ro'yxatdan o'tkazish
    function registerServiceWorker() {
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('./sw.js')
                .then(registration => {
                    console.log('Service Worker ro\'yxatdan o\'tdi:', registration);
                    checkAndScheduleNotification(); 
                })
                .catch(error => {
                    console.error('Service Worker ro\'yxatdan o\'tishda xato:', error);
                });
        }
    }

    // 2. Ruxsatni tekshirish va notifikatsiyani rejalashtirish
    function checkAndScheduleNotification() {
        if (!('Notification' in window) || Notification.permission === 'denied') {
            return;
        }

        if (Notification.permission === 'default') {
            // Agar ruxsat hali so'ralmagan bo'lsa, uni so'raymiz
            Notification.requestPermission().then(permission => {
                if (permission === 'granted') {
                    scheduleReEngagementNotification();
                }
            });
        } else if (Notification.permission === 'granted') {
            // Agar ruxsat berilgan bo'lsa, notifikatsiyani rejalashtirishga urinib ko'ramiz
            scheduleReEngagementNotification();
        }
    }

    // 3. Notifikatsiyani rejalashtirish mantiqi (setTimeout orqali)
    function scheduleReEngagementNotification() {
        const lastNotifTime = localStorage.getItem(LAST_VISIT_KEY);
        const currentTime = Date.now();
        
        // Agar birinchi marta kirish bo'lsa yoki vaqt o'tgan bo'lsa
        if (!lastNotifTime || (currentTime - lastNotifTime) > RE_ENGAGEMENT_DELAY) {
            
            // Vaqtni hisoblash: 24 soatdan keyin kelishi kerak bo'lgan vaqt
            const delayUntilNextNotification = RE_ENGAGEMENT_DELAY; 

            console.log(`Keyingi marketing notifikatsiyasi ${delayUntilNextNotification / 1000} soniyadan so'ng rejalashtirildi.`);
            
            // 24 soat kutish (Brauzer ochiq turgan holda ishlaydi)
            setTimeout(() => {
                showMarketingNotification();
            }, delayUntilNextNotification);

        } else {
             console.log("24 soat hali o'tgani yo'q, yangi notifikatsiya rejalashtirilmaydi.");
        }
    }
    
    // 4. Notifikatsiyani ko'rsatish
    function showMarketingNotification() {
        if (Notification.permission === 'granted') {
             navigator.serviceWorker.ready.then(registration => {
                registration.showNotification("🤔 Yana Biror Narsa Xarid Qilmoqchimisiz?", {
                    body: "Maxsus chegirmalarimizni ko'rib chiqing va buyurtma bering!",
                    icon: '/images/favicon.png', // Ikonka yo'lini to'g'irlang
                    tag: 're-engagement-24h',
                    vibrate: [200, 100, 200]
                });
                // Notifikatsiya yuborilgandan keyin vaqtni yangilash
                localStorage.setItem(LAST_VISIT_KEY, Date.now()); 
            });
        }
    }


    // Boshlash
    registerServiceWorker(); 
    loadMenu();
});