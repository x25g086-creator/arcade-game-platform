import asyncio
import os
import edge_tts

# 使用微软晓晓标准普通话女声
VOICE = "zh-CN-XiaoxiaoNeural"
OUTPUT_DIR = "audio"

# 与 hanzi/index.html 当前字库一致；用“字，词组”避免多音字读错
HANZI_LIST = [
    {"ch": "日", "speak": "日，太阳"},
    {"ch": "月", "speak": "月，月亮"},
    {"ch": "水", "speak": "水，河水"},
    {"ch": "火", "speak": "火，火焰"},
    {"ch": "山", "speak": "山，大山"},
    {"ch": "石", "speak": "石，石头"},
    {"ch": "田", "speak": "田，田地"},
    {"ch": "禾", "speak": "禾，禾苗"},
    {"ch": "口", "speak": "口，嘴巴"},
    {"ch": "耳", "speak": "耳，耳朵"},
    {"ch": "目", "speak": "目，眼睛"},
    {"ch": "手", "speak": "手，小手"},
    {"ch": "足", "speak": "足，足球"},
    {"ch": "天", "speak": "天，天空"},
    {"ch": "地", "speak": "地，土地"},
    {"ch": "人", "speak": "人，大人"},
]

async def main():
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    for item in HANZI_LIST:
        ch = item["ch"]
        text = item["speak"]
        out_path = os.path.join(OUTPUT_DIR, f"{ch}.mp3")
        print(f"正在生成: {out_path} ({text})")
        # 语速稍微放慢一点 (-10%)，更适合小朋友听清
        communicate = edge_tts.Communicate(text, VOICE, rate="-10%")
        await communicate.save(out_path)
    print(f"\n✅ 全部生成完成！共 {len(HANZI_LIST)} 个音频文件，保存在 ./{OUTPUT_DIR}/")

if __name__ == "__main__":
    asyncio.run(main())
