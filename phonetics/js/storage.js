const STAR_KEY = 'phonetics_stars_v1';

export function loadStars() {
  try {
    return new Set(JSON.parse(localStorage.getItem(STAR_KEY) || '[]'));
  } catch {
    return new Set();
  }
}

export function saveStars(starsSet) {
  try {
    localStorage.setItem(STAR_KEY, JSON.stringify([...starsSet]));
  } catch {
    // 忽略隐私模式等存储异常
  }
}