// ফোনের উপরের (স্ট্যাটাস) বারের রং = পাতার উপরের বারের রং (globals.css-এর --bg)
export const BAR = { dark: '#0a0f1c', light: '#f4f6fb' };

// পাতা আঁকার আগেই <head>-এ চলে: জমা থাকা থিম আর বারের রং বসায়।
// Android APK নিজেই পর্দার কিনারা সামলায়, তাই সেখানে viewport-fit=cover বাদ।
export const themeScript = `try{var d=document,t=localStorage.getItem('theme');if(t)d.documentElement.dataset.theme=t;
var c=${JSON.stringify(BAR)}[t||'dark']||'${BAR.dark}',m=d.createElement('meta');m.name='theme-color';m.id='bar-color';m.content=c;d.head.appendChild(m);
if(window.MasAndroid){var v=d.querySelector('meta[name=viewport]');if(v)v.content=v.content.replace(/,\\s*viewport-fit=cover/,'')}}catch(e){}`;

export function setBarColor(theme) {
  const m = document.getElementById('bar-color');
  if (m) m.content = BAR[theme] || BAR.dark;
}
