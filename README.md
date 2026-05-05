# Product Shot — 모바일 상품 촬영 PWA

상품 사진 한 장 → 상세페이지 이미지 + 흰 배경 썸네일 자동 생성

## 기능
- 📷 모바일 카메라로 직접 촬영 (또는 갤러리 업로드)
- 🤖 Claude AI가 상품명/설명/스펙을 자동 분석
- 🪄 브라우저에서 로컬 배경 제거 (서버 업로드 없음)
- 🖼️ 1080×1080 흰 배경 썸네일 + 세로형 상세페이지 PNG 생성
- ✏️ 결과 텍스트 직접 수정 가능
- 📱 홈화면 설치 가능 (PWA)

## 설치 방법

### 1. 파일 호스팅
PWA는 **HTTPS** 환경에서만 카메라/PWA 기능이 작동합니다. 다음 중 한 가지 방법을 선택하세요:

**A. 가장 쉬운 방법 — Netlify Drop**
1. https://app.netlify.com/drop 접속
2. `product-shot` 폴더 전체를 드래그해서 드롭
3. 받은 URL을 휴대폰에서 열면 끝

**B. GitHub Pages**
1. 새 저장소 생성 후 모든 파일 업로드
2. Settings → Pages → main 브랜치 활성화
3. `https://<id>.github.io/<repo>/` 접속

**C. 로컬 테스트 (PC에서만)**
```bash
cd product-shot
python3 -m http.server 8000
# 그러나 카메라는 https 필요 → 휴대폰 테스트는 위 A/B 방법 권장
```

### 2. Claude API 키 발급
1. https://console.anthropic.com/ 가입/로그인
2. API Keys → Create Key
3. `sk-ant-...` 형태의 키 복사

### 3. 휴대폰에서 사용
1. 위에서 받은 URL을 휴대폰 브라우저로 접속
2. 우측 상단 ⚙ 아이콘 → API 키 붙여넣기 → 저장
3. (선택) "홈 화면에 추가"로 앱처럼 설치
4. 카메라 버튼 → 상품 촬영 → 분석 시작

## 사용 흐름
1. **촬영** — 단순한 배경 위에 상품 한 개를 두고 촬영
2. **분석 (~5초)** — Claude가 이미지를 보고 상품 정보 추출
3. **배경 제거 (~30초 첫 실행)** — 첫 사용 시 모델 다운로드, 이후 빠름
4. **편집** — 자동 생성된 텍스트를 탭하여 직접 수정
5. **다운로드** — 썸네일/상세페이지 PNG 저장

## 비용 안내
이미지 분석 1회 = 약 $0.01~0.03 (Claude API 사용료)
배경 제거는 완전히 로컬에서 처리되어 비용 없음

## 파일 구조
```
product-shot/
├── index.html      # UI
├── app.js          # 로직 (카메라/API/이미지 합성)
├── manifest.json   # PWA 설정
├── sw.js           # 오프라인 캐시
├── icon-192.png    # 앱 아이콘
└── icon-512.png    # 앱 아이콘
```

## 주의사항
- API 키는 휴대폰의 localStorage에만 저장되며 외부로 전송되지 않습니다
- 카메라 권한은 첫 사용 시 허용 필요
- iOS Safari 14.5+ / Android Chrome 권장
- 첫 배경 제거는 약 50MB 모델을 다운로드합니다 (Wi-Fi 권장)
