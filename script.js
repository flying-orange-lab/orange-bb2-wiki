// 햄버거 버튼과 네비게이션 메뉴 요소를 DOM에서 선택
const hamburgerButton = document.querySelector('.hamburger-button');
const navMenu = document.querySelector('.nav-menu');

// 햄버거 버튼에 클릭 이벤트 리스너 추가
// 요소가 존재할 때만 이벤트 리스너를 추가하는 것이 안전합니다.
if (hamburgerButton && navMenu) {
    hamburgerButton.addEventListener('click', () => {
        hamburgerButton.classList.toggle('active');
        navMenu.classList.toggle('active');
    });
}

document.addEventListener('DOMContentLoaded', () => {
    const scrollToTopBtn = document.getElementById('scrollToTopBtn');

    // 사용자가 스크롤할 때 버튼을 보이거나 숨김
    window.addEventListener('scroll', () => {
        // 페이지의 수직 스크롤 위치가 300px 이상이면 버튼을 보이게 함
        if (window.scrollY > 300) {
            scrollToTopBtn.style.display = 'block';
        } else {
            scrollToTopBtn.style.display = 'none';
        }
    });

    // 버튼 클릭 시 맨 위로 스크롤
    scrollToTopBtn.addEventListener('click', () => {
        window.scrollTo({
            top: 0, // 페이지 맨 위 (0 픽셀)로 스크롤
            behavior: 'smooth' // 부드러운 스크롤 애니메이션 적용
        });
    });
});