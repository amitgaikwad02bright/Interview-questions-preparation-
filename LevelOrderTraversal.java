import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.List;
import java.util.Queue;

public class LevelOrderTraversal {
     public List<List<Integer>> levelOrder(TreeNode  root) {
        List<List<Integer>> result = new ArrayList<>();
        Queue<TreeNode> queue = new ArrayDeque<>();

        if(root == null)
            return result;

        queue.add(root);

        while (!queue.isEmpty()) {
            List<Integer> nodesAtLevel = new ArrayList<>();
            int levelWidth = queue.size();
            for(int i=0; i< levelWidth; i++) {
                TreeNode node = queue.poll();
                nodesAtLevel.add(node.val);
                if(node.left !=null)
                    queue.add(node.left);
               if(node.right !=null)
                    queue.add(node.right); 
            }
            result.add(nodesAtLevel);
        }

        return result;
    }


}
