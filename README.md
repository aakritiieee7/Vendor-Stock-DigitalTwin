# StockTwin AI

StockTwin helps FMCG distributors forecast demand, move surplus stock between depots and plan purchases. **Vendor Twin** lets you test a 14-day scenario by voice or text in eight languages. Simulations never place orders or dispatch stock.

## Try it

Open **Ask Vendor Twin** and ask “What if cola demand in Dwarka rises 20%?” Follow up with “What if the supplier is three days late?” Compare stockouts, spending and transfers against the original plan.

## Run the app

Use Python 3.12, Node.js 22+ and a Supabase project. LightGBM requires OpenMP.

1. Set `DATABASE_URL`, `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in `.env`. Add `GEMINI_API_KEY` for AI chat. Keep secrets on the server.
2. Start FastAPI from the project root.

```sh
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python -m backend.main
uvicorn backend.main:app --port 8000
```

3. In another terminal, run `npm ci` and `npm run dev`. Open [StockTwin](http://localhost:5173/app).

Sign in with Supabase for uploads and AI chat. For a loopback-only demo, set `ASSISTANT_LOCAL_DEMO=1`. Gemini receives recent messages and inventory context. Use quick commands for sensitive data.

[CSV template](public/distributor-template.csv) · [Render configuration](render.yaml) · [Vercel configuration](vercel.json)

## Data

- The NCR demo uses synthetic sales and inventory. Weather, festival and promotion adjustments are planning assumptions.
- The [Indian FMCG benchmark](https://huggingface.co/datasets/echosofmoon/IndianFmcg) has unverified provenance. It runs separately from depot planning.
- Daily UK sales are aggregated from [D. Chen’s UCI Online Retail](https://doi.org/10.24432/C5BW33). Weather summaries use [Open-Meteo](https://open-meteo.com/en/docs/historical-weather-api). Both sources use [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- District density proxies come from [South West Delhi](https://des.delhi.gov.in/sites/default/files/DES/generic_multiple_files/statistical_abstract-2024.pdf#page=160), [Gautam Buddha Nagar](https://censusindia.gov.in/nada/index.php/catalog/1212/download/3862/DH_2011_0910_PART_A_DCHB_GAUTAM_BUDDHA_NAGAR.pdf#page=15) and [Gurugram](https://gurugram.gov.in/about-district/demography/) using the 2011 Census.
