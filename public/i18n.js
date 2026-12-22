// Hextide — all player-facing text. To add a language: copy the `en` block, translate it,
// and give it a `_name` (shown in the language picker) and `_short` (shown in the header).
// Values are strings, or functions when the text depends on game state.
(() => {
  const cards = n => `${n} ${n === 1 ? 'card' : 'cards'}`;
  const pts = n => `${n} ${n === 1 ? 'point' : 'points'}`;

  const vi = {
    _name: 'Tiếng Việt', _short: 'VI',
    subtitle: 'Quần Đảo Thương Hội',
    you: 'Bạn', youObj: 'bạn', ai1: 'Hổ', ai2: 'Voi', ai3: 'Gấu',
    btnRules: 'Luật chơi', btnNew: 'Ván mới', btnLang: 'Đổi ngôn ngữ', soundOn: 'Bật âm thanh', soundOff: 'Tắt âm thanh', language: 'Ngôn ngữ',
    cancel: 'Hủy', close: 'Đóng', gotIt: 'Đã hiểu', back: '← Quay lại',
    // resources, tiles, cards
    res_wood: 'Gỗ', res_brick: 'Đất sét', res_wool: 'Len', res_grain: 'Lúa', res_ore: 'Quặng',
    tile_wood: 'Rừng thông', tile_brick: 'Đồi đất sét', tile_wool: 'Đồng cỏ', tile_grain: 'Ruộng lúa', tile_ore: 'Núi quặng', tile_desert: 'Hoang mạc',
    dev_knight: 'Vệ binh', dev_knight_d: 'Dời Toán cướp & cướp 1 lá bài',
    dev_road: 'Mở đường', dev_road_d: 'Xây miễn phí 2 con đường',
    dev_plenty: 'Mùa bội thu', dev_plenty_d: 'Lấy 2 tài nguyên bất kỳ từ kho',
    dev_mono: 'Độc quyền', dev_mono_d: 'Lấy hết 1 loại tài nguyên của mọi người',
    dev_vp: 'Kỳ quan',
    // setup screen
    setupTitle: inGame => `Thiết lập ván chơi mới${inGame ? ' — ván hiện tại sẽ bị bỏ' : ''}.`,
    yourName: 'Tên của bạn', nPlayers: 'Số người chơi', nPeople: k => `${k} người`, youPlusAI: k => `Bạn + ${k} AI`,
    winAt: 'Điểm để thắng', mapSize: 'Kích thước bản đồ', map_small: 'Nhỏ', map_medium: 'Vừa', map_large: 'Lớn', mapTiles: n => `${n} ô`, mapBest: 'gợi ý', points: n => `${n} điểm`, start: 'Bắt đầu',
    tutLabel: 'Hướng dẫn cho người mới', tutSub: 'Hiện mẹo từng bước trong lúc chơi',
    // prompts
    pickSettle: second => `Chọn vị trí đặt <b>Làng ${second ? 'thứ hai' : 'đầu tiên'}</b>`,
    pickSetupRoad: 'Đặt một <b>con đường</b> nối với làng vừa xây',
    pickRobber: 'Chọn ô đất để dời <b>Toán cướp</b> tới',
    pickFreeRoad: k => `Mở đường: đặt đường miễn phí <b>${k}/2</b>`,
    pickRoad: 'Chọn cạnh để xây <b>đường</b>', pickVillage: 'Chọn giao điểm để xây <b>Làng</b>', pickCity: 'Chọn làng để nâng cấp thành <b>Thành phố</b>',
    noRoad: 'Không còn vị trí hợp lệ để xây đường', noVillage: 'Không có vị trí hợp lệ — cần đường nối tới và cách làng khác ≥ 2 cạnh', noCity: 'Bạn không có làng nào để nâng cấp',
    drewVP: '🏛️ Bạn rút được Kỳ quan (+1 điểm bí mật)!', drew: n => `📜 Bạn rút được: ${n}`,
    // banner
    banWon: n => `🏆 ${n} đã chiến thắng!`, banTurn: n => `Lượt của ${n}…`,
    banRoll: '🎲 Lượt của bạn — gieo xúc xắc (có thể dùng thẻ Kế sách trước)', banMain: '🔨 Xây dựng, giao thương hoặc kết thúc lượt',
    // log
    logNew: n => `<b>Ván mới!</b> ${n} đi trước.`, logStart: (n, r) => `${n} nhận tài nguyên khởi đầu ${r}`,
    logRoute: (n, k) => `🛤️ ${n} giành <b>Thương lộ dài nhất</b> (${k} đoạn)`, logRouteNone: '🛤️ Danh hiệu Thương lộ dài nhất bị bỏ trống',
    logArmy: (n, k) => `🛡️ ${n} giành <b>Đội vệ binh mạnh nhất</b> (${k})`,
    logVillage: n => `${n} xây một Làng 🏠`, logCity: n => `${n} nâng cấp thành Thành phố 🏰`, logDev: n => `${n} mua 1 thẻ Kế sách 📜`,
    logSteal: (n, what, v) => `${n} cướp ${what || '1 lá bài'} của ${v}`,
    logWin: (n, k) => `🏆 ${n} chiến thắng với ${k} điểm!`, logTurn: (k, n) => `— Lượt ${k}: ${n} —`, logRoll: (n, s) => `🎲 ${n} gieo được <b>${s}</b>`,
    logBankOut: r => `Kho hết ${r} — không ai nhận.`, logGot: (n, r) => `${n} nhận ${r}`, logNone: 'Không ai nhận được tài nguyên.',
    logSeven: '☠️ Số 7! Toán cướp xuất hiện.', logDiscard: (n, r) => `${n} bỏ ${r}`,
    logRobber: (n, tile) => `${n} dời Toán cướp tới ${tile}`, logPlay: (n, c) => `${n} dùng thẻ ${c}`,
    logPlenty: (n, r) => `${n} nhận ${r} từ kho`, logMono: (n, r, k) => `${n} độc quyền ${r}: thu được ${k} lá`,
    logBank: (n, a, b) => `${n} đổi với kho ${a} → ${b}`, logTrade: (n, a, b, q) => `🤝 ${n} đổi ${a} lấy ${b} với ${q}`,
    // end screen
    youWon: 'Bạn đã chiến thắng!', aiWon: n => `${n} chiến thắng!`, afterTurns: k => `Sau ${k} lượt chơi.`,
    withWonders: k => ` (gồm ${k} Kỳ quan)`, viewBoard: 'Xem bàn cờ', playAgain: 'Chơi ván mới',
    // dialogs
    discardT: n => `Bỏ ${n} lá bài`, discardD: tot => `Bạn có ${tot} lá (>7), phải trả lại kho một nửa.`, discardOk: 'Bỏ bài',
    plentyD: 'Chọn 2 tài nguyên để lấy từ kho.', plentyOk: 'Nhận',
    monoD: 'Chọn 1 loại tài nguyên — mọi người phải đưa hết loại đó cho bạn.', monoOk: 'Chọn',
    canPick: n => `có thể chọn: ${n}`, nCards: n => `${n} lá`, have: n => `có ${n}`, inBank: n => `kho ${n}`,
    stealT: 'Cướp bài của ai?', stealD: 'Chọn một người chơi có công trình cạnh ô này.', stealBtn: 'Cướp',
    bankT: 'Giao thương với Kho / Cảng', bankD: 'Tỉ lệ mặc định 4:1. Làng/Thành ở cảng 3:1 hoặc cảng chuyên 2:1 cho tỉ lệ tốt hơn.',
    youGive: 'Bạn đưa', youGet1: 'Bạn nhận 1', youWant: 'Bạn muốn nhận', swap: 'Đổi',
    tradeT: 'Giao thương với người chơi', tradeD: 'Đưa ra đề nghị; các thương nhân AI sẽ trả lời.',
    accept: '✅ Đồng ý', refuse: '❌ Từ chối', deal: 'Chốt', propose: 'Gửi đề nghị',
    // side panel
    sidePlayers: w => `Người chơi · đích ${w} điểm`, ptsUnit: () => 'điểm', roll: 'Gieo xúc xắc',
    road: 'Đường', village: 'Làng', city: 'Thành phố', devCard: 'Thẻ Kế sách', devCards: 'Thẻ Kế sách', left: n => `còn ${n}`,
    bank: 'Đổi với kho', bankSub: '4:1 · cảng 3:1 / 2:1', trade: 'Giao thương', tradeSub: 'với người chơi', endTurn: 'Kết thúc lượt',
    yourRes: 'Tài nguyên của bạn', justBought: 'mới mua', use: 'Dùng', secretPts: n => `+${n} điểm bí mật`, noCards: 'Chưa có thẻ nào.',
    bankStock: 'Kho chung', logTitle: 'Nhật ký',
    // tutorial
    tutOffBtn: 'Tắt hướng dẫn', tutOffMsg: 'Đã tắt hướng dẫn — bật lại ở màn hình Ván mới', tipNo: (i, n) => `Mẹo ${i}/${n}`,
    tip_welcome_t: 'Chào mừng tới Hextide!',
    tip_welcome_b: w => `Mục tiêu: đạt <b>${w} điểm</b> trước các AI. 🏠 Làng = 1 điểm, 🏰 Thành phố = 2 điểm.<br>Mỗi loại ô đất cho một tài nguyên: 🌲 Rừng → Gỗ · 🧱 Đồi → Đất sét · 🐑 Đồng cỏ → Len · 🌾 Ruộng → Lúa · ⛏️ Núi đá → Quặng. Hoang mạc không cho gì.<br><span class="mute">Kéo chuột để xoay bàn cờ, lăn chuột để phóng to.</span>`,
    tip_settle_t: 'Chọn chỗ đặt Làng',
    settleFirst: 'Nên đặt Làng ở góc chạm các số <b>dễ gieo ra nhất</b>.',
    settleSecond: p => `Làng đầu cho bạn <b>${p}%</b> cơ hội nhận bài mỗi lần gieo. Làng thứ hai nên có <b>số khác</b> để tăng cơ hội.`,
    settleBest: 'Ba chỗ tốt nhất đang có <b class="hc">vòng xanh</b> trên bàn cờ:', settleTotal: p => `tổng ${p}%`,
    settleNote: second => `% = cơ hội ${second ? 'ít nhất một trong hai Làng' : 'Làng này'} nhận bài ở mỗi lần gieo. Số dễ ra: 6 và 8 (14%), 5 và 9 (11%), 4 và 10 (8%), 3 và 11 (6%), 2 và 12 (3%). Bấm vào gợi ý để đặt luôn, hoặc tự chọn vòng vàng khác.`,
    tip_road_t: 'Đặt Đường',
    tip_road_b: 'Đường đi dọc cạnh ô, nối ra từ làng của bạn. Muốn xây làng mới phải có đường dẫn tới, và làng phải cách mọi làng khác <b>ít nhất 2 cạnh</b>.',
    tip_ai_t: 'Lượt của AI',
    tip_ai_b: 'Đối thủ đang đi. Xem bảng <b>Người chơi</b> và <b>Nhật ký</b> để biết họ làm gì. Khi AI gieo trúng số ô cạnh làng của bạn, <b>bạn vẫn nhận tài nguyên</b>.',
    tip_roll_t: 'Gieo xúc xắc',
    tip_roll_b: nums => `Cộng 2 xúc xắc lại, rồi nhìn các ô mang <b>đúng con số đó</b>:<br>
      • <b>2–6 và 8–12</b>: ô đó sản xuất. Mỗi 🏠 Làng cạnh ô nhận <b>1 lá</b>, 🏰 Thành phố nhận <b>2 lá</b>. Áp dụng cho <b>mọi người chơi</b>, dù ai gieo.<br>
      • <b>7</b>: không ô nào sản xuất. Ai có hơn 7 lá phải bỏ một nửa, người gieo dời ☠️ Toán cướp và cướp 1 lá.<br>
      ${nums}<br><span class="mute">Sau mỗi lần gieo, khung này sẽ giải thích kết quả.</span>`,
    tip_build_t: 'Xây dựng & kết thúc lượt',
    tip_build_b: 'Nút sáng lên khi bạn <b>đủ tài nguyên</b>; chi phí ghi ngay dưới mỗi nút:<br>🛤️ Đường 🌲🧱 · 🏠 Làng 🌲🧱🐑🌾 · 🏰 Thành phố 🌾🌾⛏️⛏️⛏️ · 📜 Thẻ Kế sách 🐑🌾⛏️<br>Xong việc thì bấm <b>⏭️ Kết thúc lượt</b>.',
    tip_hand_t: 'Tài nguyên của bạn',
    tip_hand_b: 'Đây là các lá bài bạn đang giữ. Cẩn thận: khi có người gieo ra <b>7</b>, ai giữ <b>hơn 7 lá</b> phải bỏ một nửa!',
    tip_robber_t: 'Toán cướp',
    tip_robber_b: 'Bấm vào một ô để dời Toán cướp tới đó: ô đó <b>ngừng sản xuất</b>, và bạn được <b>cướp 1 lá</b> của người có nhà cạnh ô. Hãy nhắm vào ô số đẹp của người đang dẫn đầu.',
    tip_trade_t: 'Thiếu tài nguyên? Giao thương!',
    tip_trade_b: '<b>🏦 Đổi với kho</b>: 4 lá cùng loại → 1 lá bất kỳ. Có làng ở cảng ⚓ thì chỉ cần 3:1, cảng chuyên chỉ cần 2:1.<br><b>🤝 Giao thương</b>: đề nghị đổi bài với AI — họ đồng ý nếu có lợi cho họ.',
    tip_dev_t: 'Thẻ Kế sách',
    tip_dev_b: '🛡️ Vệ binh: dời Toán cướp · 🛤️ Mở đường: 2 đường miễn phí · 🎁 Mùa bội thu: lấy 2 lá · 💰 Độc quyền: thu hết 1 loại tài nguyên · 🏛️ Kỳ quan: +1 điểm bí mật.<br>Mỗi lượt dùng tối đa 1 thẻ, và không dùng được thẻ vừa mua.',
    tip_city_t: 'Lên Thành phố',
    tip_city_b: 'Nâng Làng thành <b>Thành phố</b>: +1 điểm và <b>gấp đôi</b> tài nguyên từ các ô quanh nó. Hãy tích Quặng ⛏️ và Lúa 🌾!',
    tip_awards_t: 'Danh hiệu +2 điểm',
    tip_awards_b: '<b>🛤️ Thương lộ dài nhất</b>: chuỗi đường liền ≥ 5 đoạn dài nhất bàn.<br><b>🛡️ Đội vệ binh mạnh nhất</b>: dùng ≥ 3 thẻ Vệ binh, nhiều nhất bàn.<br>Mỗi danh hiệu +2 điểm — và có thể bị giành lại!',
    // roll explanation
    yourNums: 'Số của bạn:', rollTitle: (n, s) => `${n} gieo được ${s}`, rollTag: 'Kết quả gieo',
    sevenOver: (n, c) => `${n} (${c} lá, bỏ ${Math.floor(c / 2)})`,
    sevenBody: (who, you, over, mustDiscard) => `<b>Số 7: không ô nào sản xuất.</b> Lần lượt:<br>
      1. Ai có hơn 7 lá phải bỏ một nửa: ${over || 'lần này không ai phải bỏ'}.<br>
      2. ${who} dời ☠️ Toán cướp sang ô khác. Ô đó ngừng sản xuất cho tới khi Toán cướp đi.<br>
      3. ${who} cướp ngẫu nhiên 1 lá của một người có nhà cạnh ô đó (nếu họ còn bài).${you ? `<br><b>${mustDiscard ? 'Hãy chọn bài để bỏ, rồi' : 'Giờ hãy'} bấm chọn một ô trên bàn cờ.</b>` : ''}`,
    rowBlocked: n => `• ${n}: bị ☠️ Toán cướp chặn, không ai nhận gì.`, rowNone: n => `• ${n}: bạn không có nhà cạnh ô này.`,
    rowGot: (n, nv, nc, k, r) => `• ${n}: bạn có ${[nv ? `${nv} 🏠 Làng` : '', nc ? `${nc} 🏰 Thành phố` : ''].filter(Boolean).join(' và ')} cạnh ô → <b>${k} ${r}</b>`,
    rollHead: (who, a, b, n) => `${who} gieo ${a} + ${b} = <b>${n}</b> → các ô số <b>${n}</b> sản xuất:`,
    rollLack: r => `Kho không đủ ${r} nên bạn không nhận đủ.`, rollYouGot: r => `Bạn nhận: <b>${r}</b>`, rollYouNone: 'Lần này bạn không nhận được gì.', rollOthers: o => `Người khác nhận: ${o}`,
    // rules
    rulesTitle: 'Luật chơi Hextide',
    rules: (nAI, win) => `
  <p style="color:#d6e1ea">Bạn và ${nAI} thương nhân AI cùng khai phá một quần đảo lục giác. <b>Người đầu tiên đạt ${win} điểm</b> trong lượt của mình sẽ thắng.</p>
  <h4>Khởi đầu</h4><ul><li>Mỗi người đặt 2 Làng + 2 Đường (đi xuôi một vòng rồi đi ngược lại). Làng thứ hai cho ngay tài nguyên từ các ô xung quanh.</li><li>Làng phải cách mọi Làng/Thành khác ít nhất 2 cạnh.</li></ul>
  <h4>Mỗi lượt</h4><ul><li><b>Gieo 2 xúc xắc</b>: mọi ô có số trùng tổng sẽ sản xuất — mỗi Làng kề ô nhận 1, Thành phố nhận 2 tài nguyên.</li>
  <li><b>Số 7</b>: ai có hơn 7 lá phải bỏ một nửa; người gieo dời <b>Toán cướp</b> tới ô khác (ô đó ngừng sản xuất) và cướp 1 lá của người có công trình cạnh ô.</li>
  <li><b>Giao thương</b>: với người chơi khác, hoặc với kho theo tỉ lệ 4:1 (cảng 3:1, cảng chuyên 2:1).</li>
  <li><b>Xây dựng</b>: 🛤️ Đường = 🌲🧱 · 🏠 Làng = 🌲🧱🐑🌾 (1 điểm) · 🏰 Thành phố = 🌾2 ⛏️3 (2 điểm) · 📜 Thẻ Kế sách = 🐑🌾⛏️</li></ul>
  <h4>Thẻ Kế sách</h4>
  <p>Mua bằng 🐑🌾⛏️, rút ngẫu nhiên từ chồng 25 thẻ. Bấm nút Dùng cạnh thẻ ở bảng điều khiển.</p>
  <div class="devrules">
    <div><i>🛡️</i><span><b>Vệ binh</b> <small>14 thẻ</small><br>Dời Toán cướp sang ô khác và cướp 1 lá của một người có nhà cạnh ô đó.<br><em>Nên dùng khi Toán cướp đang chặn ô của bạn, hoặc để chặn người dẫn đầu.</em></span></div>
    <div><i>🛤️</i><span><b>Mở đường</b> <small>2 thẻ</small><br>Xây miễn phí 2 đường: bấm lần lượt 2 cạnh sáng, nối với đường hoặc nhà của bạn. Bấm Hủy giữa chừng thì mất phần chưa đặt.<br><em>Nên dùng để tới nhanh một chỗ đẹp, hoặc giành Thương lộ dài nhất.</em></span></div>
    <div><i>🎁</i><span><b>Mùa bội thu</b> <small>2 thẻ</small><br>Lấy 2 lá tài nguyên bất kỳ từ kho, cùng loại hay khác loại đều được.<br><em>Nên dùng khi chỉ thiếu 1–2 lá để xây.</em></span></div>
    <div><i>💰</i><span><b>Độc quyền</b> <small>2 thẻ</small><br>Chọn 1 loại tài nguyên, mọi người phải đưa bạn hết các lá loại đó.<br><em>Nên dùng khi đối thủ vừa nhận nhiều một loại.</em></span></div>
    <div><i>🏛️</i><span><b>Kỳ quan</b> <small>5 thẻ</small><br>+1 điểm bí mật, tự tính ngay khi rút, không cần bấm dùng.</span></div>
  </div>
  <ul><li><b>Khi nào được dùng:</b> trong lượt của bạn, trước hoặc sau khi gieo xúc xắc.</li><li>Mỗi lượt dùng tối đa 1 thẻ. Thẻ vừa mua phải đợi tới lượt sau.</li></ul>
  <h4>Danh hiệu (+2 điểm)</h4><ul><li><b>Thương lộ dài nhất</b>: chuỗi đường liên tục ≥ 5 đoạn dài nhất (không bị cắt bởi đối thủ). Nếu đối thủ xây Làng ở giữa chuỗi sẽ cắt nó làm hai chuỗi, chỉ tính phần dài hơn.</li><li><b>Đội vệ binh mạnh nhất</b>: dùng ≥ 3 thẻ Vệ binh, nhiều nhất bàn.</li></ul>`,
  };

  const en = {
    _name: 'English', _short: 'EN',
    subtitle: 'Isles of the Trade Guild',
    you: 'You', youObj: 'you', ai1: 'Tiger', ai2: 'Elephant', ai3: 'Bear',
    btnRules: 'Rules', btnNew: 'New game', btnLang: 'Change language', soundOn: 'Turn sound on', soundOff: 'Turn sound off', language: 'Language',
    cancel: 'Cancel', close: 'Close', gotIt: 'Got it', back: '← Back',
    res_wood: 'Wood', res_brick: 'Clay', res_wool: 'Wool', res_grain: 'Wheat', res_ore: 'Ore',
    tile_wood: 'Pine forest', tile_brick: 'Clay hills', tile_wool: 'Meadow', tile_grain: 'Wheat field', tile_ore: 'Ore mountain', tile_desert: 'Desert',
    dev_knight: 'Guard', dev_knight_d: 'Move the Bandits and steal 1 card',
    dev_road: 'Pathfinder', dev_road_d: 'Build 2 roads for free',
    dev_plenty: 'Bumper Harvest', dev_plenty_d: 'Take any 2 resources from the bank',
    dev_mono: 'Monopoly', dev_mono_d: 'Take all of one resource from everyone',
    dev_vp: 'Wonder',
    setupTitle: inGame => `Set up a new game${inGame ? ' — your current game will be lost' : ''}.`,
    yourName: 'Your name', nPlayers: 'Number of players', nPeople: k => `${k} players`, youPlusAI: k => `You + ${k} AI`,
    winAt: 'Points to win', mapSize: 'Map size', map_small: 'Small', map_medium: 'Medium', map_large: 'Large', mapTiles: n => `${n} tiles`, mapBest: 'suggested', points: pts, start: 'Start',
    tutLabel: 'Beginner tutorial', tutSub: 'Shows step-by-step tips while you play',
    pickSettle: second => `Choose a spot for your <b>${second ? 'second' : 'first'} Village</b>`,
    pickSetupRoad: 'Place a <b>Road</b> next to your new Village',
    pickRobber: 'Choose a tile to move the <b>Bandits</b> to',
    pickFreeRoad: k => `Pathfinder: place free road <b>${k}/2</b>`,
    pickRoad: 'Choose an edge for your <b>Road</b>', pickVillage: 'Choose a corner for your <b>Village</b>', pickCity: 'Choose a Village to upgrade to a <b>City</b>',
    noRoad: 'There is nowhere left to build a road', noVillage: 'No valid spot — you need a road to it, at least 2 edges from other villages', noCity: 'You have no Village to upgrade',
    drewVP: '🏛️ You drew a Wonder (+1 secret point)!', drew: n => `📜 You drew: ${n}`,
    banWon: n => `🏆 ${n} won the game!`, banTurn: n => `${n}'s turn…`,
    banRoll: '🎲 Your turn — roll the dice (you may play a Strategy card first)', banMain: '🔨 Build, trade or end your turn',
    logNew: n => `<b>New game!</b> First to play: ${n}.`, logStart: (n, r) => `${n} received starting resources ${r}`,
    logRoute: (n, k) => `🛤️ ${n} claimed the <b>Longest Trade Route</b> (${k} roads)`, logRouteNone: '🛤️ Nobody holds the Longest Trade Route now',
    logArmy: (n, k) => `🛡️ ${n} claimed the <b>Strongest Guard</b> (${k})`,
    logVillage: n => `${n} built a Village 🏠`, logCity: n => `${n} upgraded to a City 🏰`, logDev: n => `${n} bought a Strategy card 📜`,
    logSteal: (n, what, v) => `${n} stole ${what || '1 card'} from ${v}`,
    logWin: (n, k) => `🏆 ${n} won with ${pts(k)}!`, logTurn: (k, n) => `— Turn ${k}: ${n} —`, logRoll: (n, s) => `🎲 ${n} rolled <b>${s}</b>`,
    logBankOut: r => `The bank is out of ${r} — nobody gets any.`, logGot: (n, r) => `${n} got ${r}`, logNone: 'Nobody got any resources.',
    logSeven: '☠️ A 7! The Bandits strike.', logDiscard: (n, r) => `${n} discarded ${r}`,
    logRobber: (n, tile) => `${n} moved the Bandits to: ${tile}`, logPlay: (n, c) => `${n} played ${c}`,
    logPlenty: (n, r) => `${n} took ${r} from the bank`, logMono: (n, r, k) => `${n} monopolised ${r} and took ${cards(k)}`,
    logBank: (n, a, b) => `${n} traded with the bank ${a} → ${b}`, logTrade: (n, a, b, q) => `🤝 ${n} traded ${a} for ${b} with ${q}`,
    youWon: 'You won!', aiWon: n => `${n} won!`, afterTurns: k => `After ${k} turns.`,
    withWonders: k => ` (incl. ${k} ${k === 1 ? 'Wonder' : 'Wonders'})`, viewBoard: 'View board', playAgain: 'Play again',
    discardT: n => `Discard ${cards(n)}`, discardD: tot => `You have ${tot} cards (more than 7), so half of them go back to the bank.`, discardOk: 'Discard',
    plentyD: 'Choose 2 resources to take from the bank.', plentyOk: 'Take',
    monoD: 'Choose 1 resource — everyone must give you all of theirs.', monoOk: 'Choose',
    canPick: n => `available: ${n}`, nCards: cards, have: n => `have ${n}`, inBank: n => `bank ${n}`,
    stealT: 'Who do you want to steal from?', stealD: 'Choose a player with a building next to this tile.', stealBtn: 'Steal',
    bankT: 'Trade with the Bank / Harbour', bankD: 'The standard rate is 4:1. A Village or City at a 3:1 harbour or a 2:1 special harbour gives you a better rate.',
    youGive: 'You give', youGet1: 'You get 1', youWant: 'You want', swap: 'Trade',
    tradeT: 'Trade with players', tradeD: 'Make an offer and the AI traders will answer.',
    accept: '✅ Accepts', refuse: '❌ Declines', deal: 'Deal', propose: 'Send offer',
    sidePlayers: w => `Players · first to ${w} points`, ptsUnit: n => n === 1 ? 'point' : 'points', roll: 'Roll the dice',
    road: 'Road', village: 'Village', city: 'City', devCard: 'Strategy card', devCards: 'Strategy cards', left: n => `${n} left`,
    bank: 'Bank trade', bankSub: '4:1 · harbour 3:1 / 2:1', trade: 'Trade', tradeSub: 'with players', endTurn: 'End turn',
    yourRes: 'Your resources', justBought: 'just bought', use: 'Play', secretPts: n => `+${n} secret ${n === 1 ? 'point' : 'points'}`, noCards: 'No cards yet.',
    bankStock: 'Bank', logTitle: 'Log',
    tutOffBtn: 'Turn off tips', tutOffMsg: 'Tips are off — turn them back on from the New game screen', tipNo: (i, n) => `Tip ${i}/${n}`,
    tip_welcome_t: 'Welcome to Hextide!',
    tip_welcome_b: w => `Goal: reach <b>${w} points</b> before the AI players. 🏠 Village = 1 point, 🏰 City = 2 points.<br>Each kind of tile gives one resource: 🌲 Forest → Wood · 🧱 Hills → Clay · 🐑 Meadow → Wool · 🌾 Field → Wheat · ⛏️ Mountain → Ore. The desert gives nothing.<br><span class="mute">Drag to rotate the board, scroll to zoom.</span>`,
    tip_settle_t: 'Choose a spot for your Village',
    settleFirst: 'Place your Village on a corner touching the numbers that are <b>rolled most often</b>.',
    settleSecond: p => `Your first Village gives you a <b>${p}%</b> chance of cards on every roll. Pick <b>different numbers</b> for the second one to raise it.`,
    settleBest: 'The three best spots have a <b class="hc">green ring</b> on the board:', settleTotal: p => `${p}% total`,
    settleNote: second => `% = chance that ${second ? 'at least one of your two Villages' : 'this Village'} gets cards on each roll. Most common numbers: 6 and 8 (14%), 5 and 9 (11%), 4 and 10 (8%), 3 and 11 (6%), 2 and 12 (3%). Click a suggestion to build there, or pick any other yellow ring.`,
    tip_road_t: 'Place a Road',
    tip_road_b: 'Roads run along tile edges, starting from your Village. To build another Village you need a road leading to it, and it must be <b>at least 2 edges</b> away from every other village.',
    tip_ai_t: "The AI's turn",
    tip_ai_b: 'Your opponents are playing. Watch the <b>Players</b> and <b>Log</b> panels to see what they do. When an AI rolls the number of a tile next to your village, <b>you still get resources</b>.',
    tip_roll_t: 'Roll the dice',
    tip_roll_b: nums => `Add the 2 dice together, then look for tiles with <b>that number</b>:<br>
      • <b>2–6 and 8–12</b>: those tiles produce. Each 🏠 Village next to one gets <b>1 card</b>, each 🏰 City gets <b>2 cards</b>. This applies to <b>every player</b>, whoever rolled.<br>
      • <b>7</b>: nothing produces. Anyone with more than 7 cards discards half, then the roller moves the ☠️ Bandits and steals 1 card.<br>
      ${nums}<br><span class="mute">After every roll, this box explains the result.</span>`,
    tip_build_t: 'Build and end your turn',
    tip_build_b: 'A button lights up when you <b>can afford it</b>; the cost is shown below each one:<br>🛤️ Road 🌲🧱 · 🏠 Village 🌲🧱🐑🌾 · 🏰 City 🌾🌾⛏️⛏️⛏️ · 📜 Strategy card 🐑🌾⛏️<br>When you are done, press <b>⏭️ End turn</b>.',
    tip_hand_t: 'Your resources',
    tip_hand_b: 'These are the cards you hold. Careful: when anyone rolls a <b>7</b>, players with <b>more than 7 cards</b> must discard half!',
    tip_robber_t: 'The Bandits',
    tip_robber_b: 'Click a tile to move the Bandits there. That tile <b>stops producing</b>, and you <b>steal 1 card</b> from a player with a building next to it. Aim for a good number that belongs to the leader.',
    tip_trade_t: 'Missing resources? Trade!',
    tip_trade_b: '<b>🏦 Bank trade</b>: 4 cards of one kind → 1 card of your choice. With a village at a harbour ⚓ it is only 3:1, or 2:1 at a special harbour.<br><b>🤝 Trade</b>: make the AI players an offer — they accept if it helps them.',
    tip_dev_t: 'Strategy cards',
    tip_dev_b: '🛡️ Guard: move the Bandits · 🛤️ Pathfinder: 2 free roads · 🎁 Bumper Harvest: take 2 cards · 💰 Monopoly: collect all of one resource · 🏛️ Wonder: +1 secret point.<br>You can play 1 card per turn, but not one you have just bought.',
    tip_city_t: 'Upgrade to a City',
    tip_city_b: 'Turn a Village into a <b>City</b>: +1 point and <b>double</b> the resources from the tiles around it. Save up Ore ⛏️ and Wheat 🌾!',
    tip_awards_t: 'Awards worth +2 points',
    tip_awards_b: '<b>🛤️ Longest Trade Route</b>: the longest unbroken chain of at least 5 roads.<br><b>🛡️ Strongest Guard</b>: the most Guard cards played, at least 3.<br>Each award is worth +2 points — and can be taken from you!',
    yourNums: 'Your numbers:', rollTitle: (n, s) => `${n} rolled ${s}`, rollTag: 'Roll result',
    sevenOver: (n, c) => `${n} (${c} cards, discards ${Math.floor(c / 2)})`,
    sevenBody: (who, you, over, mustDiscard) => `<b>A 7: no tile produces.</b> In order:<br>
      1. Anyone with more than 7 cards discards half: ${over || 'nobody this time'}.<br>
      2. ${who} ${you ? 'move' : 'moves'} the ☠️ Bandits to another tile. It stops producing until they leave.<br>
      3. ${who} ${you ? 'steal' : 'steals'} 1 random card from a player with a building next to that tile (if they have any).${you ? `<br><b>${mustDiscard ? 'Choose the cards to discard, then' : 'Now'} click a tile on the board.</b>` : ''}`,
    rowBlocked: n => `• ${n}: blocked by the ☠️ Bandits, nobody gets anything.`, rowNone: n => `• ${n}: you have no building next to this tile.`,
    rowGot: (n, nv, nc, k, r) => `• ${n}: you have ${[nv ? `${nv} 🏠 ${nv === 1 ? 'Village' : 'Villages'}` : '', nc ? `${nc} 🏰 ${nc === 1 ? 'City' : 'Cities'}` : ''].filter(Boolean).join(' and ')} here → <b>${k} ${r}</b>`,
    rollHead: (who, a, b, n) => `${who} rolled ${a} + ${b} = <b>${n}</b> → tiles numbered <b>${n}</b> produce:`,
    rollLack: r => `The bank is short of ${r}, so you did not get your full share.`, rollYouGot: r => `You get: <b>${r}</b>`, rollYouNone: 'You get nothing this time.', rollOthers: o => `Others get: ${o}`,
    rulesTitle: 'How to play Hextide',
    rules: (nAI, win) => `
  <p style="color:#d6e1ea">You and ${nAI} AI ${nAI === 1 ? 'trader' : 'traders'} are settling a group of hexagonal isles. <b>The first to reach ${win} points</b> on their own turn wins.</p>
  <h4>Setup</h4><ul><li>Everyone places 2 Villages and 2 Roads (once around in turn order, then back in reverse). Your second Village immediately gives you resources from the tiles around it.</li><li>A Village must be at least 2 edges away from every other Village or City.</li></ul>
  <h4>Each turn</h4><ul><li><b>Roll 2 dice</b>: every tile with that total produces — 1 resource for each Village next to it, 2 for each City.</li>
  <li><b>On a 7</b>: anyone with more than 7 cards discards half. The roller moves the <b>Bandits</b> to another tile (which stops producing) and steals 1 card from a player with a building next to it.</li>
  <li><b>Trade</b>: with other players, or with the bank at 4:1 (harbour 3:1, special harbour 2:1).</li>
  <li><b>Build</b>: 🛤️ Road = 🌲🧱 · 🏠 Village = 🌲🧱🐑🌾 (1 point) · 🏰 City = 🌾2 ⛏️3 (2 points) · 📜 Strategy card = 🐑🌾⛏️</li></ul>
  <h4>Strategy cards</h4>
  <p>Buy one for 🐑🌾⛏️, drawn at random from a deck of 25. Press the Play button next to a card in the side panel to use it.</p>
  <div class="devrules">
    <div><i>🛡️</i><span><b>Guard</b> <small>14 cards</small><br>Move the Bandits to another tile and steal 1 card from a player with a building next to it.<br><em>Best when the Bandits are blocking your tile, or to slow down the leader.</em></span></div>
    <div><i>🛤️</i><span><b>Pathfinder</b> <small>2 cards</small><br>Build 2 roads for free: click 2 glowing edges, one after the other, connected to your roads or buildings. If you cancel, you lose the roads you have not placed.<br><em>Best for reaching a good spot quickly, or taking the Longest Trade Route.</em></span></div>
    <div><i>🎁</i><span><b>Bumper Harvest</b> <small>2 cards</small><br>Take any 2 resource cards from the bank, the same or different.<br><em>Best when you are only 1–2 cards short of building.</em></span></div>
    <div><i>💰</i><span><b>Monopoly</b> <small>2 cards</small><br>Name 1 resource, and everyone must give you all their cards of that kind.<br><em>Best when your opponents have just collected a lot of one resource.</em></span></div>
    <div><i>🏛️</i><span><b>Wonder</b> <small>5 cards</small><br>+1 secret point, counted as soon as you draw it. You do not need to play it.</span></div>
  </div>
  <ul><li><b>When you can play one:</b> on your turn, before or after rolling the dice.</li><li>You can play 1 card per turn. A card you have just bought has to wait until your next turn.</li></ul>
  <h4>Awards (+2 points)</h4><ul><li><b>Longest Trade Route</b>: the longest unbroken chain of at least 5 roads. If an opponent builds a Village in the middle of a chain, it splits in two and only the longer part counts.</li><li><b>Strongest Guard</b>: the most Guard cards played, at least 3.</li></ul>`,
  };

  const L10N = window.L10N = { en, vi };
  const saved = () => { try { return localStorage.getItem('hextide.lang'); } catch (e) { return null; } };
  const pickLang = () => {
    const wanted = [new URLSearchParams(location.search).get('lang'), saved(), ...(navigator.languages || [navigator.language || 'en']).map(l => l.slice(0, 2).toLowerCase())];
    return wanted.find(l => l && Object.hasOwn(L10N, l)) || 'en';
  };
  window.LANG = pickLang();
  window.tr = (key, ...args) => {
    const v = L10N[window.LANG][key] ?? en[key];
    if (v === undefined) { console.warn('[i18n] missing text:', key); return key; }
    return typeof v === 'function' ? v(...args) : v;
  };
})();
