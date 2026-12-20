using System;
using Rtiqa.World.Core;
using UnityEngine;
using UnityEngine.UI;
using UnityEngine.EventSystems;

namespace Rtiqa.World.Runtime
{
    public sealed class TrainingHud : MonoBehaviour
    {
        private Font font;
        private RectTransform safe;
        private Rect lastSafe;
        private Vector2 lastScreen;
        private Text title, objective, status, inventory, score, feedback, question, explanation, languageLabel, restartLabel, interactLabel, cancelLabel;
        private Text[] answers;
        private Button interact;
        private GameObject modal;
        private HoldControl left,right,up,down;
        private bool arabic;
        private TrainingMission current;
        private Action<string> answerSelected;
        private Action restart;
        private bool confirmingReset;
        private readonly Color panel = new Color(.055f,.16f,.18f,.94f);
        private readonly Color accent = new Color(.35f,.83f,.65f,1);
        private readonly Color ink = new Color(.94f,.97f,.94f,1);
        private readonly Color muted = new Color(.76f,.87f,.84f,1);

        private string L(string ar,string en) => arabic ? ar : en;
        public bool Paused => modal && modal.activeSelf;
        public Vector2 Direction => Paused ? Vector2.zero : Vector2.ClampMagnitude(new Vector2(
            (right.Held || Input.GetKey(KeyCode.D) || Input.GetKey(KeyCode.RightArrow) ? 1 : 0) -
            (left.Held || Input.GetKey(KeyCode.A) || Input.GetKey(KeyCode.LeftArrow) ? 1 : 0),
            (up.Held || Input.GetKey(KeyCode.W) || Input.GetKey(KeyCode.UpArrow) ? 1 : 0) -
            (down.Held || Input.GetKey(KeyCode.S) || Input.GetKey(KeyCode.DownArrow) ? 1 : 0)),1);

        public void Initialize(Action<string> onAnswer, Action onRestart)
        {
            answerSelected=onAnswer; restart=onRestart;
            arabic=PlayerPrefs.GetInt("rtiqa-world.locale",1)==1;
            font=Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
            // Dynamic OS fonts provide a fallback on supported devices. Typography is validated separately on target devices.
            var canvas = gameObject.AddComponent<Canvas>(); canvas.renderMode=RenderMode.ScreenSpaceOverlay;
            var scaler=gameObject.AddComponent<CanvasScaler>(); scaler.uiScaleMode=CanvasScaler.ScaleMode.ScaleWithScreenSize;
            scaler.referenceResolution=new Vector2(1280,720); scaler.screenMatchMode=CanvasScaler.ScreenMatchMode.Expand;
            gameObject.AddComponent<GraphicRaycaster>();
            if(!FindFirstObjectByType<EventSystem>())
                new GameObject("EventSystem",typeof(EventSystem),typeof(StandaloneInputModule)).transform.SetParent(transform,false);
            safe=Rect("Safe area",transform,Vector2.zero,Vector2.one,Vector2.zero,Vector2.zero);
            var mission=Panel("Mission",safe,new Vector2(0,1),new Vector2(0,1),new Vector2(14,-156),new Vector2(470,142),panel);
            title=Label("Title",mission,new Vector2(14,104),new Vector2(442,30),25,accent,TextAnchor.MiddleLeft);
            objective=Label("Objective",mission,new Vector2(14,66),new Vector2(442,34),21,ink,TextAnchor.MiddleLeft);
            status=Label("Status",mission,new Vector2(14,10),new Vector2(442,53),19,muted,TextAnchor.MiddleLeft);
            var summary=Panel("Summary",safe,new Vector2(1,1),new Vector2(1,1),new Vector2(-266,-156),new Vector2(252,142),panel);
            score=Label("Training score",summary,new Vector2(10,77),new Vector2(232,54),26,accent,TextAnchor.MiddleCenter);
            languageLabel=MakeButton("Language",summary,new Vector2(10,10),new Vector2(110,50),()=>{ToggleLanguage();}).GetComponentInChildren<Text>();
            restartLabel=MakeButton("Restart",summary,new Vector2(128,10),new Vector2(114,50),OpenReset).GetComponentInChildren<Text>();

            var bag=Panel("Backpack",safe,new Vector2(.5f,0),new Vector2(.5f,0),new Vector2(-258,14),new Vector2(516,88),panel);
            inventory=Label("Inventory",bag,new Vector2(12,10),new Vector2(492,68),21,ink,TextAnchor.MiddleCenter);
            var pad=Rect("Direction pad",safe,Vector2.zero,Vector2.zero,new Vector2(18,14),new Vector2(260,180));
            up=DirectionButton("▲",pad,new Vector2(84,94)); left=DirectionButton("◀",pad,new Vector2(0,8));
            down=DirectionButton("▼",pad,new Vector2(84,8));right=DirectionButton("▶",pad,new Vector2(168,8));
            var action=Rect("Action",safe,new Vector2(1,0),new Vector2(1,0),new Vector2(-233,24),new Vector2(218,78));
            interact=MakeButton("Interact",action,Vector2.zero,new Vector2(218,78),OpenChallenge);
            interactLabel=interact.GetComponentInChildren<Text>();

            var overlay=Panel("Modal overlay",safe,Vector2.zero,Vector2.one,Vector2.zero,Vector2.zero,new Color(.02f,.06f,.07f,.82f));
            modal=overlay.gameObject;
            var dialog=Panel("Challenge",overlay,new Vector2(.5f,.5f),new Vector2(.5f,.5f),new Vector2(-290,-246),new Vector2(580,492),panel);
            question=Label("Question",dialog,new Vector2(22,378),new Vector2(536,96),28,accent,TextAnchor.MiddleCenter);
            explanation=Label("Explanation",dialog,new Vector2(22,320),new Vector2(536,54),18,muted,TextAnchor.MiddleCenter);
            answers=new Text[3];
            string[] ids={TrainingCatalog.CorrectAnswerId,"open-circuit","no-circuit"};
            for(int i=0;i<3;i++)
            {
                int n=i;
                answers[i]=MakeButton("Answer "+i,dialog,new Vector2(24,252-i*70),new Vector2(532,62),()=>Select(ids[n])).GetComponentInChildren<Text>();
            }
            feedback=Label("Feedback",dialog,new Vector2(22,48),new Vector2(536,54),20,new Color(1,.77f,.35f),TextAnchor.MiddleCenter);
            cancelLabel=MakeButton("Back",dialog,new Vector2(200,6),new Vector2(180,42),CloseModal).GetComponentInChildren<Text>();
            modal.SetActive(false);
        }

        private void ToggleLanguage()
        {
            arabic=!arabic;
            try
            {
                PlayerPrefs.SetInt("rtiqa-world.locale",arabic?1:0);
                PlayerPrefs.Save();
            }
            catch (Exception e) when (e is UnityException || e is PlayerPrefsException)
            {
                Debug.LogWarning("Language preference could not be saved.");
            }
            Refresh(current);
        }

        public void Refresh(TrainingMission mission)
        {
            if(mission==null)return;
            current=mission;
            TextAnchor alignment=arabic?TextAnchor.MiddleRight:TextAnchor.MiddleLeft;
            title.alignment=objective.alignment=status.alignment=alignment;
            title.text=L("رتقاء — عالم المغامرات","Rtiqa World");
            objective.text=L("مهمة 01 — أعد النور إلى المدينة","Mission 01 — Restore the city lights");
            status.text=mission.Complete ? L("نجحت! عادت الإضاءة إلى المدينة.","Success! The city lights are back.") :
                mission.InventoryCount==TrainingCatalog.Items.Count ? L("اتجه إلى محطة الطاقة وافتح التحدي.","Go to the science station and open the challenge.") :
                L("استكشف الساحة واجمع الأدوات الأربع.","Explore the grounds and collect the four tools.");
            string[] names={L("دفتر","Notebook"),L("قلم","Pencil"),L("بطارية","Battery"),L("سلك","Wire")};
            for(int i=0;i<names.Length;i++) names[i]=(mission.HasItem(TrainingCatalog.Items[i].Id)?"✓ ":"○ ")+names[i];
            inventory.text=L("الحقيبة","Backpack")+" "+mission.InventoryCount+"/4\n"+string.Join("   ",names);
            score.text=L("نقاط التدريب","Practice XP")+"\n"+mission.PracticeXp;
            languageLabel.text=L("EN","العربية");restartLabel.text=L("إعادة","Restart");
            interact.interactable=mission.CanSolve&&!Paused;
            interactLabel.text=mission.CanSolve?L("افتح التحدي","Open challenge"):L("تفاعل","Interact");
        }

        public void UpdateInteraction()
        {
            if(current==null)return;
            bool can=current.CanSolve&&!Paused;
            if(interact.interactable==can)return;
            interact.interactable=can;
            interactLabel.text=current.CanSolve?L("افتح التحدي","Open challenge"):L("تفاعل","Interact");
        }

        public void OpenChallenge()
        {
            if(current==null || !current.CanSolve || Paused) return;
            ClearInput(); confirmingReset=false; modal.SetActive(true);
            question.text=L("كيف نضيء مصباحًا في دائرة بسيطة؟","How do we light a bulb in a simple circuit?");
            explanation.text=L("محاكاة تعليمية آمنة لدائرة منخفضة الجهد.","Safe virtual model of a low-voltage circuit.");
            answers[0].text=L("نوصل البطارية والمصباح في مسار مغلق","Connect the battery and bulb in a closed loop");
            answers[1].text=L("نترك أحد الأسلاك مفصولًا","Leave one wire disconnected");
            answers[2].text=L("نستخدم المصباح وحده","Use the bulb alone");
            foreach(var answer in answers)answer.transform.parent.gameObject.SetActive(true);
            feedback.text="";cancelLabel.text=L("رجوع","Back");Refresh(current);
        }
        private void OpenReset()
        {
            ClearInput();confirmingReset=true;modal.SetActive(true);
            question.text=L("إعادة تقدم المهمة؟","Restart this mission?");
            explanation.text=L("سيُحذف تقدم التدريب المحلي.","Local training progress will be reset.");
            answers[0].text=L("إعادة","Restart");
            answers[0].transform.parent.gameObject.SetActive(true);
            answers[1].transform.parent.gameObject.SetActive(false);
            answers[2].transform.parent.gameObject.SetActive(false);
            feedback.text="";cancelLabel.text=L("إلغاء","Cancel");Refresh(current);
        }
        private void Select(string answer)
        {
            if(confirmingReset){restart();CloseModal();return;}
            answerSelected(answer);
        }
        public void WrongAnswer() => feedback.text=L("حاول مجددًا. يحتاج التيار إلى مسار مغلق.","Try again. Current needs a closed path.");
        public void CloseModal(){modal.SetActive(false);ClearInput();Refresh(current);}
        public void ClearInput(){if(left)left.Clear();if(right)right.Clear();if(up)up.Clear();if(down)down.Clear();}
        private void Update()
        {
            if(!safe)return;
            Rect area=Screen.safeArea;var size=new Vector2(Screen.width,Screen.height);
            if(size.x<=0||size.y<=0||area==lastSafe&&size==lastScreen)return;
            lastSafe=area;lastScreen=size;
            safe.anchorMin=new Vector2(area.xMin/size.x,area.yMin/size.y);
            safe.anchorMax=new Vector2(area.xMax/size.x,area.yMax/size.y);
            safe.offsetMin=safe.offsetMax=Vector2.zero;
        }

        private HoldControl DirectionButton(string symbol,RectTransform parent,Vector2 position)
        {
            var box=Panel(symbol,parent,Vector2.zero,Vector2.zero,position,new Vector2(78,78),panel);
            Label("Arrow",box,Vector2.zero,new Vector2(78,78),32,ink,TextAnchor.MiddleCenter);
            return box.gameObject.AddComponent<HoldControl>();
        }
        private Button MakeButton(string name,RectTransform parent,Vector2 position,Vector2 size,Action action)
        {
            var box=Panel(name,parent,Vector2.zero,Vector2.zero,position,size,new Color(.14f,.32f,.33f,1));
            var button=box.gameObject.AddComponent<Button>();button.targetGraphic=box.GetComponent<Image>();
            var colors=button.colors;colors.highlightedColor=new Color(.66f,.93f,.82f);colors.pressedColor=accent;button.colors=colors;
            button.onClick.AddListener(()=>action());
            Label("Caption",box,new Vector2(5,2),size-new Vector2(10,4),20,ink,TextAnchor.MiddleCenter);
            return button;
        }
        private Text Label(string name,RectTransform parent,Vector2 position,Vector2 size,int textSize,Color color,TextAnchor alignment)
        {
            var rect=Rect(name,parent,Vector2.zero,Vector2.zero,position,size);
            var label=rect.gameObject.AddComponent<Text>();label.font=font;label.fontSize=textSize;
            label.color=color;label.alignment=alignment;label.raycastTarget=false;
            label.horizontalOverflow=HorizontalWrapMode.Wrap;label.verticalOverflow=VerticalWrapMode.Truncate;return label;
        }
        private RectTransform Panel(string name,Transform parent,Vector2 min,Vector2 max,Vector2 position,Vector2 size,Color color)
        {
            var rect=Rect(name,parent,min,max,position,size);
            var image=rect.gameObject.AddComponent<Image>();image.color=color;return rect;
        }
        private static RectTransform Rect(string name,Transform parent,Vector2 min,Vector2 max,Vector2 position,Vector2 size)
        {
            var obj=new GameObject(name,typeof(RectTransform));var rect=obj.GetComponent<RectTransform>();
            rect.SetParent(parent,false);rect.anchorMin=min;rect.anchorMax=max;rect.pivot=Vector2.zero;
            rect.anchoredPosition=position;rect.sizeDelta=size;return rect;
        }
    }
}
