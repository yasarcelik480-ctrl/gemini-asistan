# Gemini Asistan (iPhone Uyumlu PWA)

Kendi **Gemini API** anahtarınla çalışan, sıfır build gerektiren (Vanilla HTML/CSS/JS), iPhone 15 Pro Max'e özel tasarlanmış kişisel AI asistan uygulaması.

## Özellikler
- **Canlı SSE Streaming:** `generativelanguage.googleapis.com/v1beta/models/{model}:streamGenerateContent?alt=sse` üzerinden anlık yanıt akışı ve durdurma (`AbortController`)
- **Güvenli Yerel Saklama:** API anahtarın yalnızca kendi cihazındaki `localStorage`'da tutulur, `x-goog-api-key` başlığı ile gönderilir
- **Dinamik Model Yenileme:** Tek dokunuşla `GET /v1beta/models` çağrısı ile anahtarının eriştiği modelleri otomatik listeler (`gemini-helium`, `gemini-3.8-flash`, `gemini-3.5-flash-lite`, `gemini-4-neon`, `gemini-4-carbon` ve özel model ID)
- **Multimodal Fotoğraf Desteği:** Kameradan çek veya galeriden seç — otomatik sıkıştırılıp `inlineData` olarak gönderilir
- **Sesli Kullanım:** Türkçe mikrofon dikte (`SpeechRecognition`) ve tek dokunuşla sesli okuma (`speechSynthesis`)
- **Düşünme Özeti:** Modelin ara muhakeme parçalarını (`thought: true`) açılabilir blokta gösterir
- **Sohbet Geçmişi & Dışa Aktarma:** Çoklu sohbet, otomatik başlık, JSON dışa aktarma
- **Çevrimdışı PWA:** `manifest.json`, `sw.js` ve özel iOS simgeleriyle tam ekran uygulama deneyimi

## iPhone'a Kurulum (3 Adım)
1. Bu klasörü **Netlify Drop**, **Cloudflare Pages**, **Vercel** veya **GitHub Pages** üzerine yükle (HTTPS gerekli).
2. Oluşan adresi iPhone'da **Safari** ile aç.
3. **Paylaş → Ana Ekrana Ekle**'ye bas.
4. Uygulamayı aç, sağ üstteki **Ayarlar** simgesinden kendi Gemini API anahtarını gir, **Bağlantıyı Test Et & Modelleri Yenile**'ye bas ve **Kaydet**.

> **Güvenlik Notu:** Bu uygulama kişisel kullanım (**BYOK — Bring Your Own Key**) içindir. Herkese açık çok kullanıcılı bir site yayınlayacaksan API anahtarını tarayıcı yerine sunucu tarafında (proxy) saklaman gerekir.
