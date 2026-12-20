using UnityEngine;
using UnityEngine.EventSystems;

namespace Rtiqa.World.Runtime
{
    public sealed class HoldControl : MonoBehaviour, IPointerDownHandler, IPointerUpHandler, IPointerExitHandler
    {
        private int? pointer;
        public bool Held => pointer.HasValue;
        public void OnPointerDown(PointerEventData eventData) { if (!pointer.HasValue) pointer=eventData.pointerId; }
        public void OnPointerUp(PointerEventData eventData) { if (pointer == eventData.pointerId) pointer=null; }
        public void OnPointerExit(PointerEventData eventData) { if (pointer == eventData.pointerId) pointer=null; }
        public void Clear() { pointer=null; }
        private void OnDisable() => Clear();
        private void OnApplicationFocus(bool focus) { if (!focus) Clear(); }
    }
}
