# Culinary Class Wars: Denver Edition

**English** | [中文](#黑白大廚丹佛版)

A simple Culinary Class Wars–style cooking battle, made for our Denver trip! One computer is all you need — no accounts, no server.

🔗 https://chiawen0104.github.io/culinary_class_wars-denver_edition/

Angel & Master: https://chiawen0104.github.io/culinary_class_wars-denver_edition/little-master.html


## How It Works

You choose the number of players (4–20; default 8), split into a Black Team and a White Team (with an odd total, one team gets one extra player). **Each team hides one spy.**

1. **Teams & Roles**: Players take turns entering their name and secretly see a full-screen card — black means Black Team, white means White Team — showing whether they're a 👩‍🍳 member or a 🕵️ **spy**. A spy secretly belongs to the other team, and types in the main ingredient for their own team's Assigned Dish (only they know they chose it).
2. **Grocery Battle**: Both teams shop together for the ingredients of both dishes, by team. The team that spends less wins (a tie is settled by coin flip).
3. **Card Draw**: The winning team picks 2 of the 6 skill cards, then the other team picks 1. All cards are revealed together once both teams have picked; the rest are unused.
4. **Cooking**: No time limit. Each team cooks two dishes: a **Free Dish** (anything goes) and an **Assigned Dish** (must use the main ingredient). Skill cards can be used at any time.
5. **Choose Judges**: Each team splits its members into two groups — **one judges the other team's Free Dish, the other judges its Assigned Dish**, no one judges twice (with an odd team size, the Free Dish gets the extra judge). Spies should secretly score the other team high!
6. **Scoring & Champion**: Each judge scores only their assigned dish; scores stay hidden until everyone has submitted. The higher total becomes the provisional champion.
7. **Guess the Spy**: Both teams each pick who they think is the spy on their own team. **Guess right and that spy's scores are removed** (no comeback steal); guess wrong and the scores still count. The champion is then decided by comparing each team's **average score**. Finally, both spies are revealed, along with their ingredient choice and the scores they gave.

## Judging Criteria

| Criteria | Points | What judges look for |
|---|---|---|
| 1. Taste | 50% | Flavor, seasoning, texture and overall balance |
| 2. Creativity | 20% | Originality, clever ideas and distinctiveness |
| 3. Ingredient Utilization | 20% | Ingredient prep, cooking technique, sensible pairing |
| 4. Presentation | 10% | Visual appeal, neatness, plating |

## Skill Cards

| Card | Effect |
|---|---|
| 🥩 Ingredient Steal | The other team names 3 non-essential ingredients; take 1 of them |
| 🤐 Mute Card | Pick one player on the other team: no talking for 5 minutes, hand signals only ⏱ |
| 🔄 Walk in Their Shoes | Pick one player from each team to swap jobs for 5 minutes — e.g. your chopper goes to cook at their station while their cook comes to chop at yours ⏱ |
| 🎲 Forced Ingredient | Name 3 ingredients you have; the other team must pick 1 and add it to one of their dishes |
| 👅 Sneak a Bite | Taste one bite of what the other team is cooking — and peek at what they're making |
| 🤝 Come Here a Sec | Borrow one player from the other team for 5 minutes. They choose who to send — it might be the spy! ⏱ |

⏱ = when the card is used, the site starts a 5-minute countdown.

Criteria, weights and cards can be edited under "⚙ 設定" (Settings) in the top-right corner.

## Saving Progress

- Every step is saved automatically in this computer's browser. Refreshing, closing the page, going offline or restarting won't lose anything.
- Only the "↺ 重來" (Reset) button clears it.
- Use the same computer, browser and URL, and don't use a private/incognito window.
- After the first visit, the page opens even without internet.

## Run Locally

Open `index.html` in a browser, or run this in the project folder:

```bash
python3 -m http.server 8123
```

Then open http://localhost:8123.

## Deploy to GitHub Pages

1. Push the code to the `main` branch on GitHub.
2. In the repo, go to **Settings → Pages**.
3. Set Source to "Deploy from a branch", choose `main` and `/ (root)`, then Save.

---

# 黑白大廚：丹佛版

[English](#culinary-class-wars-denver-edition) | **中文**

丹佛旅行限定的簡易黑白大廚料理對戰！只要一台電腦就能玩，不需要帳號、不需要伺服器。

🔗 https://chiawen0104.github.io/culinary_class_wars-denver_edition/

小天使小主人抽籤：https://chiawen0104.github.io/culinary_class_wars-denver_edition/little-master.html

## 比賽流程

總人數可以自己決定（4–20 人，預設 8 人，單數也可以，單數時隨機一隊多 1 人），分成黑隊、白隊，**每隊都藏著一位臥底**。

1. **分隊與角色**：每個人輪流輸入自己的名字，偷偷看自己的角色卡：黑底是黑隊、白底是白隊，並顯示你是「👩‍🍳 隊員」還是「🕵️ **臥底**」。臥底其實是對方的人，要自己輸入自己隊伍「指定料理」的主食材，只有他知道是自己選的。
2. **採購戰**：兩隊一起採買兩道料理的食材，以隊為單位，總花費較少的隊伍獲勝（平手擲硬幣決定）。
3. **採購戰抽卡**：採購勝隊從 6 張技能卡中選 2 張，另一隊再選 1 張。兩隊都選完才一起翻開公布，剩下的卡不使用。
4. **料理時間**：不限時，每隊完成兩道料理：**自由料理**（想煮什麼都可以）和**指定料理**（必須使用指定主食材），可以隨時使用技能卡。
5. **派出評審**：每隊隊員平分成兩組，**一組評對方的自由料理、一組評對方的指定料理**，不能重複（單數人數時自由料理多一位評審）。臥底當評審，要偷偷幫對方評高一點！
6. **評分與冠軍揭曉**：每位評審只評自己被派到的料理，送出後分數會隱藏，所有人都送出才揭曉。總分高的隊伍成為暫定冠軍。
7. **猜臥底**：兩隊各自從自己隊上選出他們覺得是臥底的人。**猜對就把臥底打的分數移除**（不會反殺），猜錯分數照算。最後比兩隊的**平均分數**決定總冠軍。最後公布兩隊的臥底、他選的主食材，以及他打的分數。

## 評審評分標準

| 評分項目 | 配分 | 評分重點 |
|---|---|---|
| 1. 味道 | 50% | 風味、調味、口感與整體平衡 |
| 2. 創意 | 20% | 原創性、料理巧思與特色 |
| 3. 食材運用 | 20% | 食材處理、烹飪技巧、搭配合理性 |
| 4. 擺盤 | 10% | 視覺美感、整潔度、呈現方式 |

## 技能卡

| 卡片 | 效果 |
|---|---|
| 🥩 食材搶奪 | 要求對手提出 3 種可被搶走的非必要食材，從中選擇 1 種奪取 |
| 🤐 主廚惦惦 | 指定對手一位選手，禁止說話 5 分鐘，只能用手勢溝通 ⏱ |
| 🔄 將心比心 | 指定我方與對手各一位選手，互換手上的工作 5 分鐘，例如我方切菜的去對方那邊炒、對方炒菜的來我方切 ⏱ |
| 🎲 強制加料 | 對手要從我方指定的 3 樣現有食材中挑 1 樣，必須加進他們其中一道料理裡 |
| 👅 偷吃一口 | 可以去試吃對手正在煮的料理一口，順便偷看他們在煮什麼 |
| 🤝 過來一下 | 向對手借一位選手幫忙 5 分鐘。對方派誰由他們決定，那個人可能剛好是臥底！ ⏱ |

⏱ = 使用時網站會自動跳出 5 分鐘倒數。

評分項目、比例和技能卡內容，都可以在網頁右上角的「⚙ 設定」修改。

## 進度保存

- 每一步都會自動存在這台電腦的瀏覽器裡。重新整理、關掉網頁、斷網、重開機都不會遺失。
- 只有按右上角的「↺ 重來」才會清除。
- 請用同一台電腦、同一個瀏覽器、同一個網址，也不要用無痕視窗。
- 打開過一次之後，沒有網路也能再次打開網頁。

## 本機執行

直接用瀏覽器打開 `index.html`，或是在這個資料夾執行：

```bash
python3 -m http.server 8123
```

然後打開 http://localhost:8123 。

## GitHub Pages 部署

1. 程式碼推送到 GitHub 的 `main` 分支。
2. 到這個儲存庫的 **Settings → Pages**。
3. 來源選「Deploy from a branch」，分支選 `main`、資料夾選 `/ (root)`，按下儲存。
