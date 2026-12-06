# Builds image specs + captions for Tue 8 - Sun 13 Dec 2026.
import json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
U = "https://robayerwealthlab.com"
def L(*items): return '<div class="list">' + ''.join(f'<div class="row"><div class="num">{i+1}</div><div>{t}</div></div>' for i,t in enumerate(items)) + '</div>'
def O(*items): return '<div class="opts">' + ''.join(f'<div class="opt"><b>{k}</b>{t}</div>' for k,t in items) + '</div>'
def S(*items): return '<div class="big">' + ''.join(f'<div class="stat"><div class="v">{v}</div><div class="l">{l}</div></div>' for v,l in items) + '</div>'
def P(t): return f'<div style="margin-top:40px">{t}</div>'
TAGS = "#RobayerWealthLab #FinancialLiteracy #Ghana"
posts = {
"2026-12-08": [
 ("1-morning-pay-yourself-first","Morning money tip","Pay <em>yourself</em> first",
  "Most people save what's left after spending. Flip it."+L("Income comes in","Save first: even 10%","Then spend what's left"),
  "Build the habit with 1-on-1 coaching","robayerwealthlab.com/services/personal-financial-coaching",
f"""PAY YOURSELF FIRST 💡

Most of us save whatever is left at the end of the month.

The problem? There's usually nothing left. 😅

Flip it:
1️⃣ Income comes in
2️⃣ Save first, even if it's just 10%
3️⃣ Spend what's left

Treat your savings like a bill you owe your future self.

Struggling to stick to it on your own? Our Personal Financial Coaching helps you build budgeting, saving and goal-tracking habits that last.
👉 {U}/services/personal-financial-coaching/

What percentage of your income do you save right now? 👇🏾

#PayYourselfFirst {TAGS}"""),
 ("2-afternoon-treasury-bills","Lunchtime lesson","Treasury bills, <em>simply</em> explained",
  "A Treasury bill is a short-term loan you give to the Government of Ghana."+L("Issued through the Bank of Ghana","Common terms: 91, 182 and 364 days","You get your money back plus interest at the end"),
  "Read our free T-bills guide","robayerwealthlab.com/investment-centre/treasury-bills",
f"""TREASURY BILLS, SIMPLY EXPLAINED 🏦

When you buy a Treasury bill (T-bill), you're lending money to the Government of Ghana for a short time.

📌 They're issued through the Bank of Ghana
📌 Common terms are 91 days, 182 days and 364 days
📌 At the end of the term, you get your money back plus interest

Many Ghanaians use T-bills as a starting point because they're short-term and easy to understand.

⚠️ Rates change over time, and every investment has some risk. Always check current rates and terms before you invest.

Want the full picture, including how to buy them? Read our free guide in the Ghana Investment Centre:
👉 {U}/investment-centre/treasury-bills/

Have you ever bought a T-bill? 👇🏾

#TreasuryBills #InvestingInGhana {TAGS}"""),
 ("3-evening-save-or-invest","This or that","GH₵500 extra this month. <em>What do you do?</em>",
  O(("A","Save it all"),("B","Invest it all"),("C","Half and half"),("D","Spend it 😅")),
  "Start investing with just GH₵100","robayerwealthlab.com/books/starting-to-invest-with-gh100",
f"""THIS OR THAT 🤔

You get an unexpected GH₵500 this month. What do you do?

A. Save it all
B. Invest it all
C. Half and half
D. Spend it 😅

Reply with A, B, C or D 👇🏾

If you picked B or C but don't know where to start, our book "Starting to Invest with GH₵100" shows you how to begin small and build confidence.
👉 {U}/books/starting-to-invest-with-gh100/

#ThisOrThat {TAGS}"""),
],
"2026-12-09": [
 ("1-morning-track-every-cedi","Morning money tip","Track every <em>cedi</em> for 7 days",
  "You can't fix what you can't see."+L("Write down everything you spend","Food, transport, data, airtime, gifts","Review it on Sunday"),
  "Get one better money tip every week, free","robayerwealthlab.com/newsletter",
f"""TRACK EVERY CEDI FOR 7 DAYS 📝

You can't fix what you can't see.

For the next 7 days, write down EVERYTHING you spend:
🍲 Food
🚕 Transport
📱 Data and airtime
🎁 Gifts and contributions

On Sunday, look at the list. Most people are surprised by at least one category.

Want practical money tips like this in your inbox every week? Join our newsletter. It's free, always.
👉 {U}/newsletter/

Which category do you think eats most of your money? 👇🏾

#TrackYourSpending {TAGS}"""),
 ("2-afternoon-shares-vs-mutual-funds","Lunchtime lesson","Shares vs <em>mutual funds</em>",
  O(("Shares","You own part of one company. You choose and manage it."),("Mutual funds","Your money is pooled with others and managed by professionals."))+P("Neither is \"better\". It depends on your goals, time and risk."),
  "Learn how mutual funds work","robayerwealthlab.com/investment-centre/mutual-funds",
f"""SHARES vs MUTUAL FUNDS 📊

📈 SHARES
You own a piece of one company. You choose what to buy, and your results depend on that company.

🤝 MUTUAL FUNDS
Your money is pooled with other investors and managed by professionals, usually spread across many investments.

Neither is automatically "better". It depends on your goals, how much time you have to research, and how much risk you can handle.

⚠️ The value of both can go up or down.

Learn how mutual funds work in Ghana, the fees to look out for and the questions to ask:
👉 {U}/investment-centre/mutual-funds/

Which one suits you better right now? 👇🏾

#MutualFunds #GhanaStockExchange {TAGS}"""),
 ("3-evening-myth-or-fact","Myth or fact?","\"You need a lot of money to <em>start investing</em>\"",
  O(("Myth","Comment MYTH"),("Fact","Comment FACT")),
  "Free lessons in our Learning Hub","robayerwealthlab.com/learn",
f"""MYTH OR FACT? 🤔

"You need a lot of money to start investing."

Comment MYTH or FACT 👇🏾

We'll share the answer tomorrow. 😉

Meanwhile, explore our free Learning Hub: practical lessons on saving, investing and building wealth in Ghana.
👉 {U}/learn/

#MythOrFact {TAGS}"""),
],
"2026-12-10": [
 ("1-morning-emergency-fund","Morning money tip","Build your <em>emergency fund</em>",
  "Myth answer: you don't need a lot to start investing. But first, protect yourself."+S(("Step 1","one month's expenses"),("Step 2","three months"),("Goal","three to six months")),
  "Read our emergency funds guide","robayerwealthlab.com/investment-centre/emergency-funds",
f"""BUILD YOUR EMERGENCY FUND FIRST 🛟

Yesterday's answer: MYTH. ✅ You don't need a lot of money to start investing.

But before you invest, protect yourself.

An emergency fund is money set aside ONLY for real emergencies: a hospital bill, losing your job, an urgent repair.

A common guideline:
1️⃣ Start with one month of expenses
2️⃣ Build to three months
3️⃣ Aim for three to six months over time

Keep it somewhere safe and easy to reach, separate from your spending money.

Learn where to keep it and how to build it step by step:
👉 {U}/investment-centre/emergency-funds/

Do you have an emergency fund yet? Yes / Not yet / Working on it 👇🏾

#EmergencyFund {TAGS}"""),
 ("2-afternoon-dividends","Lunchtime lesson","Dividends: getting paid to <em>own shares</em>",
  L("A company makes a profit","It may share part of it with shareholders","That payment is called a dividend")+P("Not every company pays dividends, and payments are never guaranteed."),
  "Get the GSE beginner's guide","robayerwealthlab.com/books/understanding-the-ghana-stock-exchange",
f"""DIVIDENDS: GETTING PAID TO OWN SHARES 💸

When you own shares in a company:

1️⃣ The company makes a profit
2️⃣ It may decide to share part of that profit with its shareholders
3️⃣ That payment is called a dividend

It's one of the two main ways shareholders can earn: dividends, and selling shares for more than you paid (capital gain).

⚠️ Not every company pays dividends, and dividends are never guaranteed.

Learn how dividends, share prices and the Ghana Stock Exchange really work in our beginner's guide 📘
👉 {U}/books/understanding-the-ghana-stock-exchange/

#Dividends #GhanaStockExchange {TAGS}"""),
 ("3-evening-parents-money-lesson","Let's talk","What did your parents teach you about <em>money?</em>",
  "Good or bad, the money lessons we grew up with shape how we save, spend and invest today.",
  "Join the Robayer WealthLab community","robayerwealthlab.com/community",
f"""LET'S TALK 💬

What's ONE thing your parents or family taught you about money?

It could be good ("always save something"), or something you've had to unlearn. 😅

The lessons we grew up with shape how we save, spend and invest today.

Share yours below 👇🏾 Let's learn from one another.

Join the Robayer WealthLab community for more conversations like this:
👉 {U}/community/

#MoneyLessons {TAGS}"""),
],
"2026-12-11": [
 ("1-morning-payday-mistake","Morning money tip","The <em>payday</em> mistake",
  "Spending first and saving \"later\" is one of the most common money mistakes."+L("Before payday: plan your spending","On payday: save first","After payday: spend from the plan"),
  "Free guide: 7 Money Mistakes","robayerwealthlab.com/free-guide",
f"""THE PAYDAY MISTAKE 💸

Payday feels great... until a week later. 😅

One of the most common money mistakes: spending first, and planning to save "later".

Try this instead:
1️⃣ Before payday: decide where the money will go
2️⃣ On payday: move your savings first
3️⃣ After payday: spend from your plan

This is one of 7 common mistakes we cover in our FREE guide, "The 7 Money Mistakes That Keep Many Ghanaians Broke".
👉 {U}/free-guide/

Be honest: how many days does your salary last? 👇🏾

#Payday {TAGS}"""),
 ("2-afternoon-money-market-funds","Lunchtime lesson","Money market funds, <em>explained</em>",
  L("Your money is pooled with other investors","Invested in short-term, lower-risk instruments","Often used for savings and short-term goals")+P("Lower risk does not mean no risk. Returns are not guaranteed."),
  "Read our money market funds guide","robayerwealthlab.com/investment-centre/money-market-funds",
f"""MONEY MARKET FUNDS, EXPLAINED 💼

A money market fund pools money from many investors and invests it in short-term, lower-risk instruments like Treasury bills and fixed deposits.

Many Ghanaians use them for:
📌 Emergency savings
📌 Short-term goals
📌 Earning more than a regular savings account

⚠️ Lower risk doesn't mean no risk. Returns aren't guaranteed, and fees differ between funds.

Learn how they work, what to compare and the questions to ask before you invest:
👉 {U}/investment-centre/money-market-funds/

Do you use a money market fund? 👇🏾

#MoneyMarketFund #InvestingInGhana {TAGS}"""),
 ("3-evening-weekend-spending","Weekend check-in","How much do you spend on <em>weekends?</em>",
  O(("A","Less than GH₵100"),("B","GH₵100 to GH₵300"),("C","More than GH₵300"),("D","I don't know 😅")),
  "Try our free money calculators","robayerwealthlab.com/calculators",
f"""WEEKEND CHECK-IN 🎉

How much do you usually spend on a weekend?

A. Less than GH₵100
B. GH₵100 to GH₵300
C. More than GH₵300
D. I honestly don't know 😅

Reply below 👇🏾 No judgement here.

Curious what your weekend spending would grow into if you saved part of it? Try our free calculators:
👉 {U}/calculators/

#WeekendSpending {TAGS}"""),
],
"2026-12-12": [
 ("1-morning-start-early","Morning money tip","The power of <em>starting early</em>",
  "GH₵100 a month for 10 years:"+S(("GH₵12,000","you put in"),("≈GH₵20,500","at 10% a year*"))+P("<span style=\"font-size:24px\">*Illustration only, compounded monthly. Returns are not guaranteed.</span>"),
  "Try the free Compound Interest Calculator","robayerwealthlab.com/calculators/compound-interest",
f"""THE POWER OF STARTING EARLY ⏳

Save GH₵100 a month for 10 years and you put in GH₵12,000.

If it earned 10% a year (compounded monthly), it could grow to about GH₵20,500. *

That extra amount is compound interest: your money earning money on top of money it already earned.

The earlier you start, the longer compounding has to work.

* This is an illustration, not a promise. Real returns vary and are not guaranteed.

Try your own numbers with our free Compound Interest Calculator:
👉 {U}/calculators/compound-interest/

What age did you start saving? 👇🏾

#CompoundInterest {TAGS}"""),
 ("2-afternoon-ssnit-pension","Lunchtime lesson","Ghana's pension system: <em>3 tiers</em>",
  L("Tier 1: basic national social security (SSNIT)","Tier 2: mandatory occupational scheme","Tier 3: voluntary, extra savings for retirement"),
  "Read our SSNIT and pension guide","robayerwealthlab.com/investment-centre/ssnit-and-pension-basics",
f"""GHANA'S PENSION SYSTEM IN 3 TIERS 👴🏾👵🏾

🔹 TIER 1: The basic national social security scheme, managed by SSNIT
🔹 TIER 2: A mandatory occupational scheme, managed by private trustees
🔹 TIER 3: Voluntary. Extra savings you choose to make for retirement

Many workers only know about Tier 1. But retirement comes faster than we think, and planning early gives you more options.

Learn how each tier works and what to check on your own statement:
👉 {U}/investment-centre/ssnit-and-pension-basics/

Need help planning for retirement? See our Retirement Planning Guidance:
👉 {U}/services/retirement-planning-guidance/

Have you ever checked your SSNIT statement? 👇🏾

#SSNIT #Pension #Retirement {TAGS}"""),
 ("3-evening-this-or-that","This or that","Quick-fire <em>money choices</em>",
  O(("1","Car now  or  land first?"),("2","Rent  or  build?"),("3","Shares  or  T-bills?"),("4","Big wedding  or  big savings?")),
  "Got a money question? Ask our assistant","robayerwealthlab.com/ai-assistant",
f"""QUICK-FIRE THIS OR THAT ⚡

1️⃣ Car now or land first?
2️⃣ Rent or build?
3️⃣ Shares or T-bills?
4️⃣ Big wedding or big savings?

Reply with your answers, e.g. "Land, Build, Shares, Savings" 👇🏾

Got a money question you've always wanted to ask? Try the Robayer WealthLab Assistant:
👉 {U}/ai-assistant/

#ThisOrThat {TAGS}"""),
],
"2026-12-13": [
 ("1-morning-challenge-recap","Challenge recap","Did you finish the <em>GH₵10 challenge?</em>",
  "If you saved GH₵10 every day this week:"+S(("GH₵70","saved this week"),("GH₵3,650","if you keep going for a year")),
  "See what your savings could grow into","robayerwealthlab.com/calculators/investment-growth",
f"""GH₵10 CHALLENGE: DAY 7 🎉

If you saved GH₵10 every day since Monday, you now have GH₵70 you didn't have last week.

Keep going for a year and that's GH₵3,650.

Did you complete the challenge? Reply:
✅ "Done!"
🔄 "Partly"
😅 "Starting again Monday"

Curious what regular savings could grow into if you invested them? Try our free Investment Growth Calculator:
👉 {U}/calculators/investment-growth/

#SavingsChallenge {TAGS}"""),
 ("2-afternoon-workshops","For your group","Money lessons for your <em>team, church or group</em>",
  L("Budgeting and saving","Investing basics in Ghana","A custom topic for your group"),
  "Book a financial literacy workshop","robayerwealthlab.com/services/financial-literacy-workshops",
f"""BRING FINANCIAL LITERACY TO YOUR GROUP 👥

Is your church, company, association or youth group ready to talk about money?

Robayer WealthLab runs practical Financial Literacy Workshops on:
📌 Budgeting and saving
📌 Investing basics in Ghana
📌 A custom topic for your group

Learning together makes it easier to build better habits together.

Find out more and request a workshop:
👉 {U}/services/financial-literacy-workshops/

Tag someone who'd want this for their group 👇🏾

#FinancialLiteracyWorkshop {TAGS}"""),
 ("3-evening-next-week","Sunday money reset","What will you do <em>differently</em> next week?",
  "This week we covered saving first, T-bills, mutual funds, emergency funds, dividends, pensions and more.",
  "Want personal guidance? Request a consultation","robayerwealthlab.com/consultation",
f"""SUNDAY MONEY RESET 🗓️

This week we talked about:
✅ Paying yourself first
✅ Treasury bills
✅ Shares vs mutual funds
✅ Emergency funds
✅ Dividends
✅ Money market funds
✅ Ghana's pension tiers

Which lesson was most useful to you? And what's ONE thing you'll do differently next week? 👇🏾

If you'd like guidance on your own situation, you can request a financial consultation with Robayer WealthLab:
👉 {U}/consultation/

#SundayReset {TAGS}"""),
],
}
for day, items in posts.items():
    out = os.path.join(ROOT, day); os.makedirs(out, exist_ok=True)
    spec = []
    for f,k,t,b,c,u,cap in items:
        spec.append(dict(file=f+".jpg",kicker=k,title=t,body=b,cta=c,url=u))
        open(os.path.join(out,f+".txt"),"w").write(cap.strip()+"\n")
    json.dump(spec, open(os.path.join(ROOT,"_tools",day+".json"),"w"), ensure_ascii=False, indent=1)
print("ok")
