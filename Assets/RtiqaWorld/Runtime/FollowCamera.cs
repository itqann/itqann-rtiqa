using UnityEngine;

namespace Rtiqa.World.Runtime
{
    public sealed class FollowCamera : MonoBehaviour
    {
        private Transform target;
        private static readonly Vector3 Offset = new Vector3(0, 9, 12);
        public void Initialize(Transform player)
        {
            target = player;
            transform.position = target.position + Offset;
            transform.LookAt(target.position + new Vector3(0, 1, -2));
        }
        private void LateUpdate()
        {
            if (!target) return;
            transform.position = Vector3.Lerp(transform.position, target.position + Offset, 1f - Mathf.Exp(-9f * Time.deltaTime));
            transform.LookAt(target.position + new Vector3(0, 1, -2));
        }
    }
}
