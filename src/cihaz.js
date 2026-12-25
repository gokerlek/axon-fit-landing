// Boyamadan önce çalışır, yazı yer değiştirmez. iPad'in Safari'si kendini Mac diye tanıtır; dokunmatik ekranı ele verir.
{
  const { userAgent, maxTouchPoints } = navigator;
  const mac = /Macintosh/.test(userAgent);
  document.documentElement.dataset.cihaz = /iPhone|iPad|iPod/.test(userAgent) || (mac && maxTouchPoints > 1) ? 'telefon' : mac ? 'mac' : 'oteki';
}
