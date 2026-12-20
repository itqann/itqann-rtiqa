using Rtiqa.World.Core;
using UnityEngine;

namespace Rtiqa.World.Runtime
{
    [RequireComponent(typeof(CharacterController))]
    public sealed class PlayerMovement : MonoBehaviour
    {
        private CharacterController motor;
        private Transform appearance;
        private float verticalSpeed;
        private const float Speed = 6f;
        public void Initialize(CharacterController controller, Transform model) { motor = controller; appearance = model; }

        public void Teleport(WorldPoint point)
        {
            motor.enabled = false;
            transform.position = new Vector3(point.X, .1f, point.Z);
            motor.enabled = true;
            verticalSpeed = 0f;
        }

        public WorldPoint Tick(Vector2 input, float deltaTime)
        {
            input = Vector2.ClampMagnitude(input, 1f);
            float dt = Mathf.Min(deltaTime, .05f);
            Vector3 direction = new Vector3(-input.x, 0f, -input.y);
            if (direction.sqrMagnitude > .0001f)
                appearance.rotation = Quaternion.Slerp(appearance.rotation, Quaternion.LookRotation(direction), dt * 14f);
            verticalSpeed = motor.isGrounded ? -2f : Mathf.Max(-20f, verticalSpeed - 20f * dt);
            Vector3 old = transform.position;
            Vector3 target = old + direction * Speed * dt;
            target.x = Mathf.Clamp(target.x, -TrainingCatalog.Boundary, TrainingCatalog.Boundary);
            target.z = Mathf.Clamp(target.z, -TrainingCatalog.Boundary, TrainingCatalog.Boundary);
            motor.Move(new Vector3(target.x - old.x, verticalSpeed * dt, target.z - old.z));
            Vector3 p = transform.position;
            if (p.y < -5f)
            {
                Teleport(TrainingCatalog.Start);
                p = transform.position;
            }
            // Collider depenetration near the outer boundary may move slightly beyond the target.
            var safe = new WorldPoint(Mathf.Clamp(p.x, -TrainingCatalog.Boundary, TrainingCatalog.Boundary),
                                      Mathf.Clamp(p.z, -TrainingCatalog.Boundary, TrainingCatalog.Boundary));
            if (safe.X != p.x || safe.Z != p.z) Teleport(safe);
            return safe;
        }
    }
}
