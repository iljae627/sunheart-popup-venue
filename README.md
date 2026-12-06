# 피니시 라인 팝업 3D 매장

[Vercel에서 열기](https://finish-line-popup.vercel.app/) · [GitHub Pages](https://iljae627.github.io/sunheart-popup-venue/)

기본 주소로 접속하면 상품 매장이 열립니다. 개인 대기표를 확인하고 쇼핑몰 계정을 연결한 뒤, 매대를 선택해 상품을 담으면 됩니다.

## [WASD 현장 시뮬레이터](./walkthrough.html)

1. 고객의 휴대폰 화면에 개인 대기표를 연결합니다. 운영자가 입장을 승인하면 3D 입장 게이트가 열립니다.
2. **WASD**로 이동합니다. **클릭하여 둘러보기**를 누르면 마우스로 시점을 돌릴 수 있습니다. 방향키나 화면 드래그로도 시점을 돌릴 수 있습니다. **전체 화면**으로 매장에 집중할 수 있습니다.
3. **쇼핑몰 계정 연결**을 누르고 입장권을 연결한 일반 계정의 장바구니를 확인합니다. 아직 계정에 입장권이 연결되지 않았다면 쇼핑몰 개인 대기표에서 연결한 뒤 돌아옵니다.
4. 매대로 다가가 화면 중앙으로 상품을 바라보면 오른쪽에 실제 쇼핑몰 상품 정보가 표시됩니다. **F** 또는 **장바구니 담기**로 상품을 1개 담습니다. 같은 계정으로 일반 쇼핑몰 장바구니를 열면 수량을 확인할 수 있습니다.

레이스웨어, 러닝 장비, 레이스 소품 매대에 상품 12종을 입체 모형으로 진열합니다. 상품 사진은 상세 패널에서 확인할 수 있습니다. 대기표와 장바구니 연결 정보는 현재 시뮬레이터 탭 메모리에 유지합니다. 장바구니 연결은 최대 15분이며, 입장권이 종료되면 즉시 다시 검증합니다.

3D 렌더러는 npm에 공개된 Three.js 0.183.2를 사용합니다. 라이선스는 vendor/three에 있습니다.


## 매장 재질

바닥과 목재, 벽에는 [Poly Haven의 CC0 재질](https://polyhaven.com/license)을 사용합니다. 사용한 스캔은 [Concrete Floor Worn 001](https://polyhaven.com/a/concrete_floor_worn_001), [Brown Planks 09](https://polyhaven.com/a/brown_planks_09), [Painted Plaster Wall](https://polyhaven.com/a/painted_plaster_wall)입니다. 진열대, 유리문, 조명과 바깥 거리의 형상은 이 프로젝트에서 구성했습니다.

창밖 풍경과 반사광은 Poly Haven의 [Urban Courtyard 02](https://polyhaven.com/a/urban_courtyard_02) 파노라마를 사용합니다.
