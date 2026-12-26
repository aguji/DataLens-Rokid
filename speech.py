"""Optional offline recognition. 16 kHz mono signed little-endian PCM."""
import json
import threading
from pathlib import Path

MODEL=Path(__file__).parent/'models'/'vosk-model-small-cn-0.22'
_lock=threading.Lock()
_model=None
WORDS="""店 本 这 周 上周 上 月 昨天 多少 是 的 呢 那 请问 查 一下 实收 实 收 净额 净 销售额
为什么 下降 增长 变化 分析 了
扣掉 扣除 退款 先 别 不要 展示 取消 确认 投 屏 直接 和 还是 西湖 核心 未知 [unk]""".split()


def recognize(pcm, shops):
    global _model
    if not 6400<=len(pcm)<=192000 or len(pcm)%2:
        raise ValueError("请录制 0.2 至 6 秒的语音")
    if not _lock.acquire(blocking=False):
        raise RuntimeError("语音识别忙，请稍后重试")
    try:
        import vosk
        if not MODEL.is_dir():
            raise RuntimeError("本机尚未安装中文模型")
        if _model is None:
            vosk.SetLogLevel(-1)
            _model=vosk.Model(str(MODEL))
        words=set(WORDS)
        for shop in shops:
            name=shop.removesuffix("店")
            if name:
                words.add(name)
                if _model.vosk_model_find_word(name)<0:
                    words.update(name)
        terms=[w for w in sorted(words) if _model.vosk_model_find_word(w)>=0]
        grammar=json.dumps([" ".join(terms)],ensure_ascii=False)
        decoder=vosk.KaldiRecognizer(_model,16000,grammar)
        decoder.AcceptWaveform(pcm)
        text=json.loads(decoder.FinalResult())["text"].replace(" ","")
        if not text or "[unk]" in text:
            raise ValueError("未听清，请重说或输入文字")
        return text
    finally:
        _lock.release()
