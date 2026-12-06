# Builds image specs + captions for Mon 21 - Sun 27 Dec 2026 (Christmas week).
import os
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "_common_head.py")).read())
TAGS = "#RobayerWealthLab #FinancialLiteracy #Ghana"
posts = {
"2026-12-21": [
 ("1-morning-shop-with-a-list","Morning money tip","Shop with a <em>list</em> this week",
  "Christmas markets are designed to make you spend more."+L("Write your list before you leave home","Set a budget for each item","Leave the extras for another day"),
  "Free guide: 7 Money Mistakes","robayerwealthlab.com/free-guide",
f"""SHOP WITH A LIST THIS WEEK 🛒

4 days to Christmas, and the markets are busy. 🎄

Shops and markets are designed to make you buy more than you planned. Protect your pocket:
1️⃣ Write your list before you leave home
2️⃣ Set a budget for each item
3️⃣ Leave the "nice to have" extras for another day

Impulse spending is one of the habits we cover in our FREE guide, "The 7 Money Mistakes That Keep Many Ghanaians Broke":
👉 {U}/free-guide/

Are you a list person or a "see and buy" person? 😅 👇🏾

#ChristmasShopping {TAGS}"""),
 ("2-afternoon-ways-to-invest","Lunchtime lesson","10 ways to invest in Ghana, <em>explained</em>",
  O(("📈","Shares (GSE)"),("🏦","T-bills and bonds"),("🤝","Mutual and money market funds"),("🏡","Real estate, gold and more")),
  "Explore the Ghana Investment Centre","robayerwealthlab.com/investment-centre",
f"""10 WAYS TO INVEST IN GHANA, EXPLAINED 🇬🇭

Shares on the Ghana Stock Exchange. Treasury bills. Government bonds. Fixed deposits. Mutual funds. Money market funds. Real estate. Gold. Pensions. Emergency funds.

Each one works differently, with different risks, time frames and costs.

Our free Ghana Investment Centre explains each one in plain language, so you can understand your options before you decide:
👉 {U}/investment-centre/

⚠️ Educational information only. Every investment carries some risk.

Which one would you like us to explain next? 👇🏾

#InvestingInGhana {TAGS}"""),
 ("3-evening-shopping-list","Let's talk","What's on your <em>Christmas</em> list?",
  "Food? Clothes for the kids? Gifts for family? Travel home?"+P("Share the one thing you're spending the most on this year."),
  "Get one better money tip every week, free","robayerwealthlab.com/newsletter",
f"""LET'S TALK 💬

What's the ONE thing you're spending the most on this Christmas?

🍗 Food
👗 Clothes
🎁 Gifts
🚌 Travelling home
⛪ Church and family contributions

Tell us below 👇🏾

Want practical money tips in your inbox every week? Join our free newsletter:
👉 {U}/newsletter/

#ChristmasInGhana {TAGS}"""),
],
"2026-12-22": [
 ("1-morning-save-your-bonus","Morning money tip","Got a bonus or gift money? <em>Save some first</em>",
  "Before it disappears into December:"+L("Decide how much to save before you spend","Put it somewhere separate","Enjoy the rest guilt-free"),
  "Plan it with our free Savings Goal Calculator","robayerwealthlab.com/calculators/savings-goal",
f"""GOT A BONUS OR GIFT MONEY? SAVE SOME FIRST 💰

End-of-year bonuses and gift money have a way of disappearing by January. 😅

Before you spend it:
1️⃣ Decide how much to save, even a small portion
2️⃣ Move it somewhere separate from your spending money
3️⃣ Enjoy the rest guilt-free 🎉

Want to see how quickly you could reach a savings goal? Try our free Savings Goal Calculator:
👉 {U}/calculators/savings-goal/

#SaveFirst {TAGS}"""),
 ("2-afternoon-gift-for-a-child","Lunchtime lesson","The best gift for a child? <em>A head start</em>",
  "Saving GH₵50 a month from birth:"+S(("GH₵10,800","put in over 18 years"),("≈GH₵30,000","at 10% a year*"))+P("<span style=\"font-size:24px\">*Illustration only, compounded monthly. Returns are not guaranteed.</span>"),
  "Try the free Compound Interest Calculator","robayerwealthlab.com/calculators/compound-interest",
f"""THE BEST GIFT FOR A CHILD? A HEAD START 🎁👶🏾

Toys are forgotten by February. A savings habit lasts a lifetime.

Saving GH₵50 a month from a child's birth means putting in GH₵10,800 over 18 years.

If it earned 10% a year (compounded monthly), it could grow to about GH₵30,000. *

That's the power of starting early and letting time do the work.

* Illustration only. Real returns vary and are not guaranteed.

Try your own numbers with our free Compound Interest Calculator:
👉 {U}/calculators/compound-interest/

#CompoundInterest {TAGS}"""),
 ("3-evening-myth-saving-rich","Myth or fact?","\"Saving is only for people who <em>earn a lot</em>\"",
  O(("Myth","Comment MYTH"),("Fact","Comment FACT")),
  "Free lessons in our Learning Hub","robayerwealthlab.com/learn",
f"""MYTH OR FACT? 🤔

"Saving money is only for people who earn a lot."

Comment MYTH or FACT 👇🏾

We'll share the answer tomorrow morning. 😉

Meanwhile, explore our free Learning Hub: books, articles, calculators and tools organised into learning paths:
👉 {U}/learn/

#MythOrFact {TAGS}"""),
],
"2026-12-23": [
 ("1-morning-saving-is-a-habit","Morning money tip","Saving is a <em>habit</em>, not an income level",
  "Answer: MYTH. People on every income can build the habit:"+L("Start with any amount, even GH₵5","Save on the same day every week","Increase it a little when your income grows"),
  "Build the habit with 1-on-1 coaching","robayerwealthlab.com/services/personal-financial-coaching",
f"""SAVING IS A HABIT, NOT AN INCOME LEVEL 💪🏾

Yesterday's answer: MYTH. ✅

Many people with high incomes save nothing, and many people with small incomes save consistently. The difference is the habit.

1️⃣ Start with any amount, even GH₵5
2️⃣ Save on the same day every week
3️⃣ Increase it a little whenever your income grows

Want help building habits that stick? See our Personal Financial Coaching:
👉 {U}/services/personal-financial-coaching/

#SavingsHabit {TAGS}"""),
 ("2-afternoon-holiday-scams","Stay safe","Watch out for <em>holiday scams</em>",
  L("Never share your mobile money PIN with anyone","Check your own wallet before \"refunding\" a wrong transfer","Be careful of deals that look too good to be true"),
  "Read practical money lessons on our blog","robayerwealthlab.com/blog",
f"""WATCH OUT FOR HOLIDAY SCAMS ⚠️

Scammers are busy in December too. Protect yourself and your family:

🔒 Never share your mobile money PIN or verification codes with anyone, even someone claiming to be from your network
💸 Got a "wrong transfer" message asking you to send money back? Check your own wallet balance first. Many of these are fake.
🛍️ Be careful of online deals, giveaways and "cheap" goods that look too good to be true

Share this with someone who needs the reminder. 🙏🏾

Read more practical money lessons on our blog:
👉 {U}/blog/

#ScamAlert {TAGS}"""),
 ("3-evening-travelling-home","Let's talk","Travelling home for <em>Christmas?</em>",
  "Where are you spending Christmas this year?"+P("Tell us your hometown below. 🇬🇭"),
  "Join the Robayer WealthLab community","robayerwealthlab.com/community",
f"""LET'S TALK 💬

Are you travelling home for Christmas this year? 🚌✈️

Tell us where you'll be spending Christmas below 👇🏾 Let's see how many regions we cover! 🇬🇭

Safe travels, and remember to set a travel budget before you go. 😉

Join the Robayer WealthLab community:
👉 {U}/community/

#ChristmasInGhana {TAGS}"""),
],
"2026-12-24": [
 ("1-morning-dont-spend-january","Christmas Eve","Don't spend <em>January's</em> money today",
  "Enjoy Christmas fully, but keep these untouched:"+L("Rent","School fees","Transport to work","Bills due in January"),
  "Plan your goals with our free Goal Planner","robayerwealthlab.com/goal-planner",
f"""CHRISTMAS EVE REMINDER 🎄

Enjoy Christmas fully, but keep January's money safe:

🏠 Rent
🎒 School fees
🚌 Transport to work
💡 Bills due in January

The best Christmas is one you don't regret on 5th January. 😅

Plan your money goals for the new year with our free Financial Goal Planner:
👉 {U}/goal-planner/

#ChristmasEve {TAGS}"""),
 ("2-afternoon-gift-a-book","Last-minute gift idea","Give a gift that <em>grows</em>",
  "Still looking for a gift? Give someone the knowledge to start investing."+P("A beginner's guide to the Ghana Stock Exchange, delivered instantly as an eBook."),
  "Understanding the Ghana Stock Exchange","robayerwealthlab.com/books/understanding-the-ghana-stock-exchange",
f"""LAST-MINUTE GIFT IDEA 🎁📘

Still looking for a gift for a friend, sibling or young adult in your life?

Give them something that can grow long after Christmas: the knowledge to start investing.

"Understanding the Ghana Stock Exchange" is a beginner's guide to owning a piece of Ghana's biggest companies. It's an eBook, so it's delivered instantly. No traffic, no queues. 😉
👉 {U}/books/understanding-the-ghana-stock-exchange/

#GiftIdeas #GhanaStockExchange {TAGS}"""),
 ("3-evening-christmas-eve","Christmas Eve","From all of us at <em>Robayer WealthLab</em>",
  "Thank you for learning with us this year. Tonight, rest, celebrate and enjoy the people you love. 💚💛",
  "Browse our financial eBooks for Ghana","robayerwealthlab.com/books",
f"""HAPPY CHRISTMAS EVE 🎄✨

From all of us at Robayer WealthLab: thank you for learning, saving and growing with us this year.

Tonight, rest. Celebrate. Enjoy the people you love. 💚💛

And when you're ready to start the new year strong, our financial eBooks for Ghana are here for you:
👉 {U}/books/

Where small money builds big futures.

#ChristmasEve {TAGS}"""),
],
"2026-12-25": [
 ("1-morning-merry-christmas","Merry Christmas","Merry <em>Christmas!</em> 🎄",
  "Wishing you and your family a joyful, peaceful Christmas.<div style=\"margin-top:40px\">May the new year bring growth in every area of your life, including your finances. 💚💛</div>",
  "Free tools to start the new year strong","robayerwealthlab.com",
f"""MERRY CHRISTMAS! 🎄🎉

From all of us at Robayer WealthLab, we wish you and your family a joyful and peaceful Christmas.

May the coming year bring growth in every area of your life, including your finances. 💚💛

Enjoy today with the people you love.

When you're ready, our free tools, guides and calculators will be here:
👉 {U}/

#MerryChristmas {TAGS}"""),
 ("2-afternoon-best-gifts","Christmas reflection","The best gifts <em>aren't bought</em>",
  L("Time with family","Health","Peace of mind","Knowledge that lasts"),
  "Free money resources and tools","robayerwealthlab.com/resources",
f"""THE BEST GIFTS AREN'T BOUGHT 💛

⏳ Time with family
💪🏾 Good health
😌 Peace of mind
📚 Knowledge that lasts a lifetime

Money is a tool to protect these things, not to replace them.

Whenever you're ready to learn, our free money resources and tools are here:
👉 {U}/resources/

What are you most grateful for this Christmas? 👇🏾

#Gratitude {TAGS}"""),
 ("3-evening-best-gift-today","Let's talk","What's the best gift you <em>received</em> today?",
  "Big or small, share your favourite Christmas moment below. 🎁",
  "Get one better money tip every week, free","robayerwealthlab.com/newsletter",
f"""LET'S TALK 💬🎄

What's the best gift you received today, or the best moment you had?

Big or small, share it below 👇🏾

And if you'd like a practical money tip every week in the new year, join our free newsletter:
👉 {U}/newsletter/

#MerryChristmas {TAGS}"""),
],
"2026-12-26": [
 ("1-morning-boxing-day-check","Boxing Day","How much did <em>Christmas</em> cost?",
  "Take 5 minutes today:"+L("Check your mobile money and bank balances","Add up what you spent","Compare it with your budget"),
  "Try our free money calculators","robayerwealthlab.com/calculators",
f"""HAPPY BOXING DAY 🎁

Now that the celebrations have calmed down, take 5 minutes today:

1️⃣ Check your mobile money and bank balances
2️⃣ Add up what you spent over Christmas
3️⃣ Compare it with your budget

No judgement, just awareness. It's the first step to planning a better next December.

Our free calculators can help you plan ahead for next year:
👉 {U}/calculators/

#BoxingDay {TAGS}"""),
 ("2-afternoon-plan-school-fees","Plan ahead","School fees are <em>coming</em>",
  "January school fees catch many parents off guard."+L("Find out the exact amounts now","List any other back-to-school costs","Set aside the money before New Year spending"),
  "Financial Education services","robayerwealthlab.com/services/financial-education",
f"""SCHOOL FEES ARE COMING 🎒

For many parents, January school fees arrive right after the most expensive month of the year.

Get ahead of it:
1️⃣ Find out the exact fees now
2️⃣ List the other back-to-school costs: books, uniforms, transport
3️⃣ Set the money aside before New Year spending begins

Want structured lessons on planning your family's finances? See our Financial Education services:
👉 {U}/services/financial-education/

#BackToSchool {TAGS}"""),
 ("3-evening-rate-christmas-spending","Be honest","How was your <em>Christmas spending?</em>",
  O(("A","Stayed on budget 💪🏾"),("B","A little over"),("C","Way over 😅"),("D","What budget?")),
  "Want personal guidance? Request a consultation","robayerwealthlab.com/consultation",
f"""BE HONEST 👀

How was your Christmas spending this year?

A. Stayed on budget 💪🏾
B. A little over
C. Way over 😅
D. What budget? 🤣

Reply below 👇🏾

If you'd like help making 2027 your strongest financial year yet, you can request a one-on-one consultation:
👉 {U}/consultation/

#ChristmasSpending {TAGS}"""),
],
"2026-12-27": [
 ("1-morning-write-goals","Morning money tip","5 days to 2027: <em>write your money goals</em>",
  L("One savings goal","One debt or spending goal","One learning or investing goal")+P("Write them down. Goals on paper are easier to keep."),
  "Plan your goals with our free Goal Planner","robayerwealthlab.com/goal-planner",
f"""5 DAYS TO 2027: WRITE YOUR MONEY GOALS ✍🏾

Don't wait for 1st January. Write down three money goals today:

1️⃣ One savings goal (how much, by when?)
2️⃣ One debt or spending goal
3️⃣ One learning or investing goal

Goals written down are much easier to keep than goals in your head.

Turn them into a clear plan with our free Financial Goal Planner:
👉 {U}/goal-planner/

Share one of your goals below 👇🏾

#2027Goals {TAGS}"""),
 ("2-afternoon-invest-2027","Lunchtime lesson","Start investing in 2027, <em>the smart way</em>",
  L("Build your emergency fund","Learn how each investment works","Start small and stay consistent"),
  "Get the book: Starting to Invest with GH₵100","robayerwealthlab.com/books/starting-to-invest-with-gh100",
f"""START INVESTING IN 2027, THE SMART WAY 📈

Want 2027 to be the year you finally start investing? Follow this order:

1️⃣ Build your emergency fund first
2️⃣ Learn how each investment works, and its risks
3️⃣ Start small, and stay consistent

You don't need a lot of money. You need a plan.

Our book "Starting to Invest with GH₵100" shows you how to take that first step with confidence 📘
👉 {U}/books/starting-to-invest-with-gh100/

#Investing2027 {TAGS}"""),
 ("3-evening-workshop-2027","Sunday money reset","Start 2027 strong, <em>together</em>",
  "Planning a new-year kick-off for your team, church or association? Make money skills part of it.",
  "Book a financial literacy workshop","robayerwealthlab.com/services/financial-literacy-workshops",
f"""SUNDAY MONEY RESET 🗓️

What a week! We covered Christmas shopping, saving bonuses, scams, gifts that grow and planning for 2027. 🎄

Which tip will you take into the new year? 👇🏾

Planning a new-year kick-off for your team, church or association? Make money skills part of it with a Robayer WealthLab Financial Literacy Workshop:
👉 {U}/services/financial-literacy-workshops/

#SundayReset {TAGS}"""),
],
}
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "_common_tail.py")).read())
