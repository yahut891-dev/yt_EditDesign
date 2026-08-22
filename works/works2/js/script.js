document.addEventListener('DOMContentLoaded', () => {
    // 星空装飾のスクロール連動パララックス
    const starField = document.querySelector('.star-field');
    if (starField) {
        let ticking = false;
        window.addEventListener('scroll', () => {
            if (!ticking) {
                window.requestAnimationFrame(() => {
                    const offset = window.scrollY * 0.25;
                    starField.style.transform = `translateY(${offset}px)`;
                    ticking = false;
                });
                ticking = true;
            }
        });
    }

    // Mobile menu toggle
    const mobileMenuButton = document.getElementById('mobile-menu-button');
    const mobileMenu = document.getElementById('mobile-menu');
    mobileMenuButton.addEventListener('click', () => {
        mobileMenu.classList.toggle('hidden');
    });

    // Close mobile menu on link click
    const allNavLinks = document.querySelectorAll('.nav-link');
    allNavLinks.forEach(link => {
        link.addEventListener('click', () => {
            if (!mobileMenu.classList.contains('hidden')) {
                 mobileMenu.classList.add('hidden');
            }
        });
    });
    
    // Header background color change on scroll
    const header = document.getElementById('header');
    window.addEventListener('scroll', () => {
        if (window.scrollY > 50) {
            header.classList.add('py-2');
            header.classList.remove('py-4');
        } else {
            header.classList.add('py-4');
            header.classList.remove('py-2');
        }
    });

    // Activate nav link on scroll
    const sections = document.querySelectorAll('main section[id]');
    const navLinks = document.querySelectorAll('.nav-link');

    const activateNavOnScroll = () => {
        let currentSection = 'home';
        
        sections.forEach(section => {
            const sectionTop = section.offsetTop;
            if (window.pageYOffset >= sectionTop - header.offsetHeight) {
                currentSection = section.getAttribute('id');
            }
        });

        navLinks.forEach(link => {
            link.classList.remove('nav-active');
            if (link.getAttribute('href').includes(currentSection)) {
                link.classList.add('nav-active');
            }
        });
    };
    
    window.addEventListener('scroll', activateNavOnScroll);
    activateNavOnScroll();

    // Calendar Logic
    const monthYearEl = document.getElementById('month-year');
    const calendarGridEl = document.getElementById('calendar-grid');
    const prevMonthBtn = document.getElementById('prev-month');
    const nextMonthBtn = document.getElementById('next-month');
    const selectedDateEl = document.getElementById('selected-date');

    let currentDate = new Date();
    let selectedDate = null;
    const availabilityData = {};

    function getAvailability(date) {
        const dateString = date.toISOString().split('T')[0];
        if (!availabilityData[dateString]) {
            const rand = Math.random();
            if (rand < 0.6) {
                availabilityData[dateString] = '〇'; // Available
            } else if (rand < 0.9) {
                availabilityData[dateString] = '△'; // Limited
            } else {
                availabilityData[dateString] = '×'; // Full
            }
        }
        // 木曜日は定休日
        if (date.getDay() === 4) { // 0:Sun, 1:Mon, ..., 4:Thu
            return '×';
        }
        return availabilityData[dateString];
    }


    function renderCalendar() {
        const year = currentDate.getFullYear();
        const month = currentDate.getMonth();

        monthYearEl.textContent = `${year}年 ${month + 1}月`;
        calendarGridEl.innerHTML = '';

        const firstDayOfMonth = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        
        const dayHeaders = ['日', '月', '火', '水', '木', '金', '土'];
        dayHeaders.forEach(day => {
            const dayEl = document.createElement('div');
            dayEl.textContent = day;
            dayEl.className = 'font-bold gold-text';
            calendarGridEl.appendChild(dayEl);
        });

        for (let i = 0; i < firstDayOfMonth; i++) {
            const emptyEl = document.createElement('div');
            calendarGridEl.appendChild(emptyEl);
        }

        const today = new Date();
        today.setHours(0, 0, 0, 0); // Normalize today to the start of the day for accurate comparison

        for (let day = 1; day <= daysInMonth; day++) {
            const dayEl = document.createElement('div');
            dayEl.className = 'calendar-day p-2 flex flex-col items-center justify-center h-12';

            const dayNumber = document.createElement('span');
            dayNumber.textContent = day;
            dayNumber.className = 'day-number w-8 h-8 flex items-center justify-center';
            dayEl.appendChild(dayNumber);
            
            const thisDate = new Date(year, month, day);

            if (thisDate < today) {
                dayEl.classList.add('disabled');
            } else {
                dayEl.classList.add('cursor-pointer');
                const availability = getAvailability(thisDate);

                const availabilityEl = document.createElement('span');
                availabilityEl.textContent = availability;
                availabilityEl.className = 'availability-status';

                if (availability === '〇') {
                    availabilityEl.classList.add('status-available');
                } else if (availability === '△') {
                    availabilityEl.classList.add('status-limited');
                } else {
                    availabilityEl.classList.add('status-full');
                }
                
                dayEl.appendChild(availabilityEl);

                if (availability === '×') {
                    dayEl.classList.add('disabled');
                } else {
                     dayEl.addEventListener('click', () => {
                        if (selectedDate) {
                            document.querySelector('.calendar-day.selected')?.classList.remove('selected');
                        }
                        selectedDate = new Date(year, month, day);
                        dayEl.classList.add('selected');
                        selectedDateEl.textContent = `${year} / ${String(month + 1).padStart(2, '0')} / ${String(day).padStart(2, '0')}`;
                    });
                }
            }
            
            const todayForClass = new Date();
            if (year === todayForClass.getFullYear() && month === todayForClass.getMonth() && day === todayForClass.getDate()) {
                dayEl.classList.add('today');
            }
            
            if (selectedDate && day === selectedDate.getDate() && month === selectedDate.getMonth() && year === selectedDate.getFullYear()) {
                dayEl.classList.add('selected');
            }

            calendarGridEl.appendChild(dayEl);
        }
    }

    prevMonthBtn.addEventListener('click', () => {
        currentDate.setMonth(currentDate.getMonth() - 1);
        renderCalendar();
    });

    nextMonthBtn.addEventListener('click', () => {
        currentDate.setMonth(currentDate.getMonth() + 1);
        renderCalendar();
    });
    
    // Guest Counter Logic
    const guestBtns = document.querySelectorAll('.guest-btn');
    guestBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const countEl = btn.parentElement.querySelector('.guest-count');
            let count = parseInt(countEl.textContent);
            if (btn.classList.contains('plus')) {
                count++;
            } else if (btn.classList.contains('minus') && count > 1) {
                count--;
            }
            countEl.textContent = count;
        });
    });


    renderCalendar();
});
