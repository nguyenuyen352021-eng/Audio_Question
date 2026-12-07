This is a new [**React Native**](https://reactnative.dev) project, bootstrapped using [`@react-native-community/cli`](https://github.com/react-native-community/cli).

# Getting Started

> **Note**: Make sure you have completed the [Set Up Your Environment](https://reactnative.dev/docs/set-up-your-environment) guide before proceeding.

## Step 1: Start Metro

First, you will need to run **Metro**, the JavaScript build tool for React Native.

To start the Metro dev server, run the following command from the root of your React Native project:

```sh
# Using npm
npm start

# OR using Yarn
yarn start
```

## Step 2: Build and run your app

With Metro running, open a new terminal window/pane from the root of your React Native project, and use one of the following commands to build and run your Android or iOS app:

### Android

```sh
# Using npm
npm run android

# OR using Yarn
yarn android
```

### iOS

For iOS, remember to install CocoaPods dependencies (this only needs to be run on first clone or after updating native deps).

The first time you create a new project, run the Ruby bundler to install CocoaPods itself:

```sh
bundle install
```

Then, and every time you update your native dependencies, run:

```sh
bundle exec pod install
```

For more information, please visit [CocoaPods Getting Started guide](https://guides.cocoapods.org/using/getting-started.html).

```sh
# Using npm
npm run ios

# OR using Yarn
yarn ios
```

If everything is set up correctly, you should see your new app running in the Android Emulator, iOS Simulator, or your connected device.

This is one way to run your app — you can also build it directly from Android Studio or Xcode.

## Step 3: Modify your app

Now that you have successfully run the app, let's make changes!

Open `App.tsx` in your text editor of choice and make some changes. When you save, your app will automatically update and reflect these changes — this is powered by [Fast Refresh](https://reactnative.dev/docs/fast-refresh).

When you want to forcefully reload, for example to reset the state of your app, you can perform a full reload:

- **Android**: Press the <kbd>R</kbd> key twice or select **"Reload"** from the **Dev Menu**, accessed via <kbd>Ctrl</kbd> + <kbd>M</kbd> (Windows/Linux) or <kbd>Cmd ⌘</kbd> + <kbd>M</kbd> (macOS).
- **iOS**: Press <kbd>R</kbd> in iOS Simulator.

## Congratulations! :tada:

You've successfully run and modified your React Native App. :partying_face:

### Now what?

- If you want to add this new React Native code to an existing application, check out the [Integration guide](https://reactnative.dev/docs/integration-with-existing-apps).
- If you're curious to learn more about React Native, check out the [docs](https://reactnative.dev/docs/getting-started).

# Troubleshooting

If you're having issues getting the above steps to work, see the [Troubleshooting](https://reactnative.dev/docs/troubleshooting) page.

# Learn More

To learn more about React Native, take a look at the following resources:

- [React Native Website](https://reactnative.dev) - learn more about React Native.
- [Getting Started](https://reactnative.dev/docs/environment-setup) - an **overview** of React Native and how setup your environment.
- [Learn the Basics](https://reactnative.dev/docs/getting-started) - a **guided tour** of the React Native **basics**.
- [Blog](https://reactnative.dev/blog) - read the latest official React Native **Blog** posts.
- [`@facebook/react-native`](https://github.com/facebook/react-native) - the Open Source; GitHub **repository** for React Native.

## Audio Question

Tab **Hôm nay** là trang **Text to Speech**:

- Nhập văn bản (tối đa 4.000 ký tự), chọn Tiếng Việt hoặc English và giọng đọc có trên thiết bị, rồi bấm **Chuyển thành MP3**.
- App lưu MP3 cuối cùng vào Documents/SpeechMP3 của ứng dụng. WAV và các file tạm được dọn sau khi chuyển; cache của tác vụ bị gián đoạn được dọn khi mở lại app.
- Danh sách hiển thị tất cả audio do Text to Speech tạo, kể cả audio đã thêm vào thư mục. Các MP3 đã nhập trước đây vẫn nằm trong tab Thư mục.
- Mỗi card có phát/dừng, thêm vào thư mục và xóa. **Chọn nhiều** hỗ trợ phát theo thứ tự, xóa và thêm vào thư mục hàng loạt.
- **Xóa tại Text to Speech** có xác nhận, xóa file vật lý và gỡ các tham chiếu tới audio trong thư mục/nhóm. App tạm chuyển file vào SpeechTrash trước khi lưu thư viện; nếu lưu lỗi, file được khôi phục. Nếu bị đóng giữa chừng, app tiếp tục dọn hoặc khôi phục khi mở lại.
- Xóa audio tại chi tiết thư mục vẫn chỉ cập nhật thư viện, không gọi luồng xóa file vật lý của Text to Speech.

Trong **Thư mục**, chọn thư mục rồi chạm **+** để nhập một hoặc nhiều MP3. Cài đặt phát, lặp và nhóm theo ngày/nhóm tự tạo vẫn sử dụng được.

### Thư viện và xuất file giọng nói

`@mhpdev/react-native-speech` cung cấp danh sách giọng đọc và ID giọng hệ thống. Phiên bản 1.4.4 chưa có API xuất file, nên package nội bộ `native/speech-file` bổ sung cầu nối `AQSpeechFile.synthesize`:

- iOS: AVSpeechSynthesizer.writeUtterance xuất buffer, chuẩn hóa thành WAV PCM 16-bit mono.
- Android: TextToSpeech.synthesizeToFile tạo WAV bằng giọng được chọn.
- `@bitnet-infotech/react-native-wav-to-mp3` mã hóa WAV thành MP3 128 kbps; nếu native trả MP3 thì bỏ qua mã hóa lại.
- `@dr.pogodin/react-native-fs` quản lý file trong sandbox; không cần quyền microphone hay quyền đọc/ghi toàn bộ bộ nhớ.

Giọng khả dụng phụ thuộc gói giọng nói đã cài trên thiết bị. Nếu thiếu giọng, cần cài trong cài đặt Text to Speech của hệ điều hành. Audio lưu trong sandbox của ứng dụng, không tự xuất vào thư viện Music/Downloads.

Trên Android, `postinstall` chạy `scripts/fix-android-mp3-jni.js` để sửa chữ ký JNI của thư viện mã hóa: `bitrate` và `quality` phải là Kotlin `Int` (JNI `jint`), thay vì `Int?` (Java `Integer`). Nếu không khớp kiểu, mã native có thể nhận sai giá trị và làm ứng dụng crash khi chuyển MP3. Script áp dụng lại an toàn khi cài dependencies; nếu cài với `--ignore-scripts`, chạy `node scripts/fix-android-mp3-jni.js` trước khi build. Script cũng sửa `isTurboModule` thành `false`: encoder dùng cầu nối legacy và cần được React Native New Architecture truy cập qua lớp interop, nếu khai báo TurboModule sẽ gây lỗi “package doesn’t seem to be linked”. Cần build và cài lại app Android để bản sửa native có hiệu lực.

Sau khi cài dependencies bằng `npm install`, cần build lại app để liên kết native modules:

```sh
bundle exec pod install --project-directory=ios
npm run ios
# hoặc
npm run android
```

Kiểm tra: `npx tsc --noEmit`, `npm run lint`, `npm test -- --runInBand --watchman=false`.

### Build iOS

Project dùng **CocoaPods** để liên kết React Native và native modules. Mở `ios/Audio_Question.xcworkspace` trong Xcode; không chạy `react-native spm update` cho cấu hình này.

```sh
bundle exec pod install --project-directory=ios
xcodebuild -workspace ios/Audio_Question.xcworkspace \
  -scheme Audio_Question -configuration Debug \
  -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath /private/tmp/audio-question-ios-build CODE_SIGNING_ALLOWED=NO
```

Podfile đặt deployment target tối thiểu cho cả resource bundles để tương thích Xcode 27. Build cho iPhone thật cần cấu hình signing của tài khoản Apple Developer trong Xcode.

### Quyền truy cập MP3

App dùng `@react-native-documents/picker` ở chế độ `import`, mở **Tệp (Files)** của iOS để người dùng chọn MP3. iOS cấp quyền cho các tệp được chọn và cung cấp bản sao cho app; sau khi bấm **Lưu**, app chuyển bản sao vào Documents riêng. Không cần `react-native-permissions`, quyền Ảnh, microphone hay Apple Music cho luồng này. File MP3 cần có trong Files/iCloud Drive hoặc nhà cung cấp tệp được thiết bị hỗ trợ.

Truy cập thư viện Apple Music là chức năng khác, cần quyền Media Library và không phải luồng nhập file MP3 hiện tại.

Tham khảo: [Apple — Accessing Documents](https://developer.apple.com/library/archive/documentation/FileManagement/Conceptual/DocumentPickerProgrammingGuide/AccessingDocuments/AccessingDocuments.html).

### Ngắt quãng giữa các câu

Trong danh sách audio, chọn **Thời gian ngắt quãng**: Không nghỉ, 30 giây, 1 phút, 2 phút hoặc **Tự nhập**. Khi tự nhập, chọn đơn vị **Giây / Phút**; hỗ trợ số thập phân như `1,5` phút. Bấm **Xong** để đóng bàn phím.

Thời gian nghỉ bắt đầu khi một audio phát xong; app đếm ngược rồi phát câu kế tiếp. Không chờ trước câu đầu hoặc sau câu cuối. Bấm **Dừng phát** để hủy cả audio và thời gian chờ. Chọn thời gian trước khi bắt đầu phát; giá trị tự nhập phải lớn hơn 0 và không quá 24 giờ.

### Home và thư mục

- Tab **Câu hỏi hôm nay** hiển thị audio được thêm trong ngày theo lịch của thiết bị, bao gồm audio trong thư mục.
- Tab **Thư mục** cho tạo thư mục bằng tên riêng. Chạm thư mục để mở trang chi tiết độc lập, không hiển thị top tabs. Trang này có tên thư mục, nút quay lại danh sách, toàn bộ audio bên trong, thêm MP3 và phát.
- Audio thêm trực tiếp ở tab hôm nay được lưu trong **Chưa phân loại**; vẫn có thể mở lại ở đây vào những ngày sau.
- Nút **▶** ở mỗi audio chỉ phát audio đó. **Phát tất cả** phát lần lượt danh sách đang xem và áp dụng thời gian ngắt quãng. Chuyển sang audio khác sẽ dừng bài cũ; đổi tab/thư mục hủy cả audio và thời gian chờ.
- Dữ liệu cũ được nâng cấp một lần, giữ nguyên đường dẫn MP3 và đưa vào danh sách hôm nay/Chưa phân loại. Thư mục và danh sách audio được lưu trên thiết bị.

### Xóa và chọn nhiều audio

- Vuốt hàng audio sang trái để hiện nút **Xóa** phía sau, bấm để xóa audio khỏi danh sách trong app. Tệp MP3 gốc trên thiết bị không bị xóa.
- Bấm **Chọn nhiều** hoặc nhấn giữ một audio để vào chế độ chọn. Chạm audio để chọn/bỏ chọn, dùng **Chọn tất cả / Bỏ chọn tất cả** nếu cần.
- **Xóa đã chọn** xóa các audio được chọn khỏi thư viện của app.
- **Thêm vào thư mục** cho chọn thư mục có sẵn hoặc nhập tên rồi bấm **Tạo thư mục và thêm**. Audio được chuyển sang thư mục đích, giữ nguyên tệp và ngày thêm, không nhân bản audio.
- **Hủy chọn** thoát chế độ chọn. Việc đổi tab hoặc thư mục cũng xóa lựa chọn hiện tại. Xóa/chuyển audio dừng lượt phát và thời gian chờ; nếu lưu thất bại, app giữ nguyên danh sách và lựa chọn để thử lại.
